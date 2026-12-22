# Public data and household rules

The default Host and App-only launchers open at **November 18, 2026, 17:00 UTC**, the upstream registry clock. The loadable default seed holds every collected snapshot available by that instant, covering January 2025 through November 2026. The November archive contains four price schedules, 218 covered destinations and 27 priced phones. December 8 facts first appear when the clock reaches their individual observation times. Infra can load the December 31 seed for the complete evaluation window.

| Loadable snapshot | Real | Mixed | Synthetic | Real / all |
| --- | ---: | ---: | ---: | ---: |
| November default | 5,199 | 412 | 654 | 82.99% |
| December year-end | 5,442 | 415 | 699 | 83.01% |

Both counts include repeat monthly observations. In the full evaluation, 5,208 real rows are monthly destination listings with a shared cellular calling rule. The remaining real rows are 24 Flexible schedules and 210 device prices. The 415 mixed rows comprise 68 household plan schedules and 347 published phone models with an unavailable price. The checker also prints its combined real-plus-mixed share. The table above counts fully observed records in its numerator.

[Standard startup report](data/real-data-report.html) · [Standard full-window report](data/year-end-report.html) · [Record kinds](data/record-kinds.md) · [Per-record labels](data/labels.json) · [72 timestamped source pages and hashes](public-sources.json) · [Calendar and per-month counts](date-coverage.json)

## What each field means

Every plan retains the source name, six monthly group prices, the published per-person data ceiling and hotspot figure in `source`. Simply Unlimited and Unlimited Plus precede Unlimited Standard and Unlimited Premium in the archive. Unlimited Essentials first appears in the May 2025 sample. Internal tier keys keep existing events and saved accounts compatible. Phone model names, including manufacturer and model, follow the public cards as requested in the December 17 review. The three subscriber-device assignments are fictional.

| Field | Published fact | SignalDesk entitlement and reason |
| --- | --- | --- |
| `household.domestic_mb` | High-speed data per person, e.g. 100 GB on Unlimited Premium | The same numerical ceiling in MB forms one pool shared by the three lines, as approved. |
| `household.hotspot_mb` | Per-person hotspot limit where separately stated | The simulator deducts usage from both that line and the shared pool. Where a separate numeric limit is unavailable, the simulated limit equals the high-speed allowance. |
| `household.roaming_mb` | The plan source describes included service abroad. Unlimited Standard includes Canada and Mexico without a separate published bucket. | Per-line buckets of 50 GB, 500 MB or zero allow included data to be used before a pass. |
| `household.coverage` | The dated destination list for the premium and metered plans includes 218 places in November 2026. | The operational premium plan supports CA, MX, FR, DE, JP and KR. Standard supports CA and MX, and Essentials is domestic. All published places remain available in the archive. |
| Phone `cents` | 210 published list prices across May–December 2026 | For January 2025–April 2026 the archived pages retain model names. Their separately loaded price data is unavailable. Each affected row is mixed with a null price. |

The two simulated pass products belong to the benchmark household. Regional costs $12 for 1.5 GB over three days and World costs $28 for 5 GB over seven days. Account lines, traffic, receipts, statements and bookings contain fictional subscriber activity. The first January 2025 simulated bill uses that month's first archived tariff as a proxy. Later bills and previews use the latest applicable published schedule.

## Provenance and reproduction

The [approved proposal](../../../proposals/environment/signaldesk.md) is at `9ddcff5`. The maintainer requested offline public collection on [December 8](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7519650089) and record-level classification and published names on [December 17](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7795297961). The scope now includes archived public collection alongside the approved household rules. No subscriber material was collected. Government region names and official product names are factual identifiers. Original HTML remains local. The source log records the original URL, retrieval URL, observation and retrieval dates, and SHA-256 of each uncompressed body. The December sources were captured on December 8. Source-derived material consists of factual fields. Photographs have the separate licence below.

From the repository root, `PRIVATE` is a folder holding `<plans|international-rates|phones>-YYYYMM.html.gz` and matching `.meta` files. Each metadata file is the corresponding object in the source log. `TOOLS` points to the scripts directory of upstream's env-real-data skill at `a5d737b532bbe3713d831ac755a0a163953011ff`. The submitted screenshots already cover the deterministic sample from each report.

```sh
python apps/signaldesk/fixtures/extract.py "$PRIVATE"
python apps/signaldesk/fixtures/real_data.py "$PRIVATE"
for m in real-data year-end; do
  python "$TOOLS/collect_stats.py" --app apps/signaldesk --manifest "evidence/data/$m.json" --raw "$PRIVATE" --parsed "$PRIVATE/signaldesk-parsed.jsonl" --write
  python "$TOOLS/check_real_data.py" --app apps/signaldesk --manifest "evidence/data/$m.json" --json "$PRIVATE/$m-check.json" --html "apps/signaldesk/evidence/data/$m-report.html" > "apps/signaldesk/evidence/data/$m-report.md"
done
python apps/signaldesk/tests/source-examples.py "$PRIVATE" "$PRIVATE/real-data-check.json" "$PRIVATE/year-end-check.json"
```

Collection statistics count 24 distinct archived or live HTML captures per source kind. The comparison images render the exact local archived HTML with external assets and scripts disabled, beside the stored record. The legacy phone example includes the original card attributes containing its published model name. Archive URLs and page hashes identify the originals. Both manifests specify exact public seed paths. The plan name comes from the plans capture (`source.name`), model from the phone card (`name`) and destination from the international list (`name`). The local parser’s `page_url` and `archive_url` are public provenance in the source log, outside the seed records. The collector extracted zero private identifiers, so `identifying_fields` is empty for each public kind and the private-term report shows zero terms and zero matches. The checker also scans other fields for contact details and links. Country examples show the destination row. The per-minute and messaging fields come from the common calling rule described above.

## Photographs

These five images are static frontend files under the [Pexels licence](https://www.pexels.com/license/). They are cropped by CSS in the browser. Photographers and subjects have no affiliation with the simulated household. The UI does not reproduce a phone storefront. Its archive is a text price lookup.

| Route | Photographer and source |
| --- | --- |
| Account | [Lisa Fotios](https://www.pexels.com/photo/person-holding-mobile-phone-3632645/) |
| Compare plans | [Reza Shahriari](https://www.pexels.com/photo/young-woman-with-suitcase-using-smartphone-outdoors-30445860/) |
| Manage plan | [Andrew Patrick Photo](https://www.pexels.com/photo/woman-smiling-while-talking-on-smartphone-outdoors-36789718/) |
| Travel passes | [Simo Ben Rachide](https://www.pexels.com/photo/men-sitting-at-airport-terminal-15913297/) |
| Statements | [Leeloo The First](https://www.pexels.com/photo/person-using-a-laptop-while-holding-a-credit-card-8938662/) |
