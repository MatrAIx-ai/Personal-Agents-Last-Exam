# Data coverage: Lungelot

Window **2025-01-01 to 2026-12-31**, time zone `America/Denver`. From the repository root: node apps/lungelot/scripts/coverage-report.cjs (rewrites evidence/coverage-report.json and .md and evidence/data/record-kinds.md).

Overall: **passed** (each file loaded through real Core with its clock; loaded data equal to the file; quality gate; one retrieval per loaded source; no history after the clock).

Every dated field is counted as its America/Denver calendar date (date-only fields as that date); a record counts once, in the month of its kind's date (primary kinds: the date fields the approved plan names; extra kinds: payments, announcements and price notices; other kinds: their natural date). The CPI release-date row repeats the CPI values by their release date and is not added to the totals. Real: price_index and market_facts records; mixed: hours changes whose holiday cites a source and price notices whose basis cites one; synthetic: every other record of records(seed).

## Default seed

File `apps/lungelot/data/default-seed.json` (446398 bytes, SHA-256 `1f355a3b75feda3f5b8d16f457c224ce8d21ffebc9c6cf60ae2c0d8045961959`), clock `2026-11-18T09:00:00-07:00`.

- Loaded through `env.load_seed` with `virtual_now` and its own bundle: ready, 871 records, quality gate passed. `env.snapshot`: virtual_now `2026-11-18T09:00:00-07:00`, initial_virtual_now `2026-11-18T09:00:00-07:00`.
- SHA-256 of canonical JSON: file `31a4993dfc1e37ff244283043a331151cdb08b873f9e38f929d8b6d571c8bd6e`, loaded snapshot data `31a4993dfc1e37ff244283043a331151cdb08b873f9e38f929d8b6d571c8bd6e` (equal).
- Records (records(seed)): **871**: real 26, mixed 23, synthetic 822; activity entries 840.
- Global deduplicated distinct dates in the window: **510** (primary date fields only: 502). Primary date fields in the window run from 2025-01-01 to 2026-12-25; over every record kind the earliest date is 2012-04-14 and the latest 2027-01-01; records dated outside the window: 27.
- Gaps: months without any record: none; longest run without a primary-dated record up to the clock: 20 days (2026-07-12 to 2026-07-31).
- December check: passed (history after the clock: none); December 2026 records by kind: hours change (from) 2.
- Records with no creating operation dated after the default seed's clock (2026-11-18T09:00:00-07:00): none, so this file has no announcements, session notes or CPI values dated after 2026-11-18.
- Scheduled futures (dated after the clock): 5: pts-nadia-20261124 2026-11-24, hrs-all-20261126 2026-11-26, hrs-eastgate-20261207 2026-12-07, hrs-all-20261225 2026-12-25, price-all_clubs-20270101 2027-01-01.

**Anchor:** Real data loaded as records: 22 published values of the U.S. consumer price index for club membership and participant sports fees (BLS, the 2024-09 base month and one per month from 2025-01 to 2026-10; October 2025 was never published) and 4 published U.S. fitness-facility dues figures (HFA). Mixed records: 22 holiday-hours entries (OPM date and name; hours invented) and 1 price notice (BLS CPI 12-month change). Everything else (822 records) is synthetic. Calibration-only sources load nothing.

| Kind | Role | Entries | Real | Mixed | Synthetic | Distinct dates | Earliest | Latest | Out of window | After clock | Months without records (inside its span) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | --- |
| charge (billing date) | primary | 28 | 0 | 0 | 28 | 28 | 2025-01-05 | 2026-11-05 | 0 | 0 | - |
| check-in (at) | primary | 601 | 0 | 0 | 601 | 461 | 2025-01-02 | 2026-11-18 | 0 | 0 | - |
| guest pass (visit_date) | primary | 18 | 0 | 0 | 18 | 18 | 2025-03-22 | 2026-11-14 | 0 | 0 | 2025-12, 2026-03, 2026-06, 2026-07 |
| freeze (start) | primary | 1 | 0 | 0 | 1 | 1 | 2026-06-05 | 2026-06-05 | 0 | 0 | - |
| PT session (start) | primary | 20 | 0 | 0 | 20 | 20 | 2025-02-13 | 2026-11-24 | 0 | 1 | 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| notice (sent_at) | primary | 10 | 0 | 0 | 10 | 10 | 2025-04-17 | 2026-11-10 | 0 | 0 | 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2026-01, 2026-02, 2026-04, 2026-06, 2026-07, 2026-08, 2026-10 |
| hours change (from) | primary | 27 | 0 | 22 | 5 | 27 | 2025-01-01 | 2026-12-25 | 0 | 3 | 2025-03, 2026-03, 2026-04, 2026-08 |
| CPI value (period, first day) | primary | 22 | 22 | 0 | 0 | 21 | 2024-09-01 | 2026-10-01 | 1 | 0 | 2025-10 |
| dues figure (published_on) | primary | 4 | 4 | 0 | 0 | 1 | 2025-04-07 | 2025-04-07 | 0 | 0 | - |
| payment (at) | extra | 28 | 0 | 0 | 28 | 28 | 2025-01-05 | 2026-11-05 | 0 | 0 | - |
| announcement (posted_at) | extra | 35 | 0 | 0 | 35 | 34 | 2025-01-14 | 2026-11-12 | 0 | 0 | 2026-06 |
| price notice (noticed_at) | extra | 2 | 0 | 1 | 1 | 2 | 2025-11-14 | 2026-11-10 | 0 | 0 | 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10 |
| CPI value (released_on) | extra | 22 | - | - | - | 21 | 2024-10-10 | 2026-11-10 | 1 | 0 | 2025-11 |
| price-book entry (effective_from) | other | 5 | 0 | 0 | 5 | 1 | 2024-01-01 | 2027-01-01 | 4 | 1 | - |
| plan change (requested_at) | other | 3 | 0 | 0 | 3 | 3 | 2025-03-12 | 2026-08-10 | 0 | 0 | 2025-04, 2025-05, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| receipt (issued_at) | other | 28 | 0 | 0 | 28 | 28 | 2025-01-05 | 2026-11-05 | 0 | 0 | - |
| cancellation (requested_at) | other | 1 | 0 | 0 | 1 | 1 | 2025-12-03 | 2025-12-03 | 0 | 0 | - |
| add-on (added_on) | other | 2 | 0 | 0 | 2 | 2 | 2025-06-14 | 2026-08-10 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| card (added_on) | other | 3 | 0 | 0 | 3 | 1 | 2024-09-05 | 2025-05-02 | 2 | 0 | - |
| PT package (purchased_on) | other | 2 | 0 | 0 | 2 | 2 | 2025-02-10 | 2026-08-20 | 0 | 0 | 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| club (opened_on) | other | 12 | 0 | 0 | 12 | 1 | 2012-04-14 | 2026-10-01 | 11 | 0 | - |
| trainer (since) | other | 9 | 0 | 0 | 9 | 0 | 2017-09-18 | 2024-02-05 | 9 | 0 | - |
| guest (undated) | other | 8 | 0 | 0 | 8 | 0 | - | - | 0 | 0 | - |
| plan (undated) | other | 2 | 0 | 0 | 2 | 0 | - | - | 0 | 0 | - |

Records per month (America/Denver date of each kind's field):

| Month | charge | check-in | guest pass | freeze | PT session | notice | hours change | CPI value | dues figure | payment | announcement | price notice | CPI value (released_on) | price-book entry | plan change | receipt | cancellation | add-on | card | PT package | club | trainer | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 1 | 24 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 28 |
| 2025-02 | 2 | 18 | 0 | 0 | 2 | 0 | 1 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 28 |
| 2025-03 | 2 | 18 | 1 | 0 | 2 | 0 | 0 | 1 | 0 | 2 | 2 | 0 | 1 | 0 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 30 |
| 2025-04 | 1 | 19 | 1 | 0 | 3 | 1 | 1 | 1 | 4 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 31 |
| 2025-05 | 1 | 18 | 2 | 0 | 3 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 29 |
| 2025-06 | 2 | 22 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 33 |
| 2025-07 | 1 | 25 | 1 | 0 | 3 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 33 |
| 2025-08 | 1 | 28 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 34 |
| 2025-09 | 1 | 35 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 40 |
| 2025-10 | 1 | 34 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 41 |
| 2025-11 | 1 | 25 | 1 | 0 | 0 | 1 | 2 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 3 | 31 |
| 2025-12 | 1 | 31 | 0 | 0 | 0 | 2 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 38 |
| 2026-01 | 1 | 29 | 1 | 0 | 0 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 35 |
| 2026-02 | 2 | 32 | 1 | 0 | 0 | 0 | 2 | 1 | 0 | 2 | 3 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 43 |
| 2026-03 | 1 | 30 | 0 | 0 | 0 | 2 | 0 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 36 |
| 2026-04 | 1 | 34 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 41 |
| 2026-05 | 1 | 32 | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 40 |
| 2026-06 | 1 | 6 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 10 |
| 2026-07 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| 2026-08 | 2 | 32 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 44 |
| 2026-09 | 1 | 44 | 1 | 0 | 2 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 52 |
| 2026-10 | 1 | 42 | 1 | 0 | 2 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 51 |
| 2026-11 | 1 | 22 | 1 | 0 | 1 | 1 | 2 | 0 | 0 | 1 | 2 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 31 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |

Retrievals through the App's own tools (Agent connection, same run):

| Source | Tool | Arguments | Result | Excerpt | Passed |
| --- | --- | --- | --- | --- | --- |
| opm-federal-holidays | `lungelot.clubs.list` | `{"date":"2026-11-26"}` | ok (version 2.0) | `{"club":"Riverside","hours_on_date":{"closed":false,"open":"08:00","close":"14:00","change_id":"hrs-all-20261126"},"change":{"change_id":"hrs-all-20261126","kind":"hours","holiday":{"name":"Thanksgiving Day","source_id":"opm-federal-holidays"}}}` | yes |
| bls-cpi-serf01 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"price_history_entry":{"effective_from":"2026-01-01","monthly_cents":3299,"notice_id":"pcn-allclubs-2026","basis":{"source_id":"bls-cpi-serf01","series_id":"CUUR0000SERF01","period":"2025-09","base_period":"2024-09","index_ids":["cpi-serf01-202409","cpi-serf01-202509"],"change_tenths_pct":62}},"basis_values":[{"index_id":"cpi-serf01-202409","period":"2024-09","value":"159.907","released_on":"2024-10-10"},{"index_id":"cpi-serf01-202509","period":"2025-09","value":"169.758","released_on":"2025-10-24"}],"price_index_loaded":22}` | yes |
| hfa-consumer-report-2025 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"market":{"fact_id":"mkt-median_monthly_dues-2024","cents":3800,"data_year":2024,"published_on":"2025-04-07","source_title":"Health & Fitness Association, 2025 U.S. Health & Fitness Consumer Report (data year 2024)"}}` | yes |
| evaluation-dataset | `lungelot.visits.list` | `{"month":"2026-11","member_id":"mbr-nadia"}` | ok (version 2.0) | `{"admitted":10,"refused":0,"oldest":"chk-nadia-20261102","newest":"chk-nadia-20261118"}` | yes |
| bulk-text | `lungelot.clubs.list` | `{}` | ok (version 2.0) | `{"announcement":{"announcement_id":"ann-riverside-20261102","title":"Riverside sets winter lap lane schedule"},"text":"drafted bank"}` | yes |
| hfa-press-2024 | - | - | not loaded; no retrieval | HFA release of 2024-10-16 (2023 average dues); corroborates a dues figure | yes |
| bls-atus-a3 | - | - | not loaded; no retrieval | BLS ATUS Table A-3 (2025); named by the approved plan for check-in hour weights; not fetched at build, nothing from it stored | yes |
| B1 /company/policies/member_policies | - | - | not loaded; no retrieval | reference page, read 2026-11-29; rule structures | yes |
| B2 /members/cancel | - | - | not loaded; no retrieval | reference page, read 2026-11-29; cancellation methods | yes |
| C1 /Pages/MembershipQuestions.aspx | - | - | not loaded; no retrieval | reference page, read 2026-11-29; freeze rules | yes |

## End-of-window seed

File `apps/lungelot/data/end-seed.json` (482498 bytes, SHA-256 `fdf951d5d85e88fbf1b6c7b947304e394798dc259f455a3c1308fafa566d9501`), clock `2026-12-31T21:00:00-07:00`.

- Loaded through `env.load_seed` with `virtual_now` and its own bundle: ready, 946 records, quality gate passed. `env.snapshot`: virtual_now `2026-12-31T21:00:00-07:00`, initial_virtual_now `2026-12-31T21:00:00-07:00`.
- SHA-256 of canonical JSON: file `f4e662df31c0a7bac6aa5e14972547e0ea3bb0c2258522e259d9c42043210964`, loaded snapshot data `f4e662df31c0a7bac6aa5e14972547e0ea3bb0c2258522e259d9c42043210964` (equal).
- Records (records(seed)): **946**: real 26, mixed 23, synthetic 897; activity entries 917.
- Global deduplicated distinct dates in the window: **545** (primary date fields only: 537). Primary date fields in the window run from 2025-01-01 to 2026-12-31; over every record kind the earliest date is 2012-04-14 and the latest 2027-01-01; records dated outside the window: 27.
- Gaps: months without any record: none; longest run without a primary-dated record up to the clock: 20 days (2026-07-12 to 2026-07-31).
- December check: passed (history after the clock: none); December 2026 records by kind: charge (billing date) 1, check-in (at) 47, guest pass (visit_date) 1, PT session (start) 2, notice (sent_at) 1, hours change (from) 2, payment (at) 1, receipt (issued_at) 1.
- Records with no creating operation dated after the default seed's clock (2026-11-18T09:00:00-07:00): none, so this file has no announcements, session notes or CPI values dated after 2026-11-18.
- Scheduled futures (dated after the clock): 1: price-all_clubs-20270101 2027-01-01.

**Anchor:** Real data loaded as records: 22 published values of the U.S. consumer price index for club membership and participant sports fees (BLS, the 2024-09 base month and one per month from 2025-01 to 2026-10; October 2025 was never published) and 4 published U.S. fitness-facility dues figures (HFA). Mixed records: 22 holiday-hours entries (OPM date and name; hours invented) and 1 price notice (BLS CPI 12-month change). Everything else (897 records) is synthetic. Calibration-only sources load nothing.

| Kind | Role | Entries | Real | Mixed | Synthetic | Distinct dates | Earliest | Latest | Out of window | After clock | Months without records (inside its span) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | --- |
| charge (billing date) | primary | 29 | 0 | 0 | 29 | 29 | 2025-01-05 | 2026-12-05 | 0 | 0 | - |
| check-in (at) | primary | 666 | 0 | 0 | 666 | 498 | 2025-01-02 | 2026-12-31 | 0 | 0 | - |
| guest pass (visit_date) | primary | 19 | 0 | 0 | 19 | 19 | 2025-03-22 | 2026-12-12 | 0 | 0 | 2025-12, 2026-03, 2026-06, 2026-07 |
| freeze (start) | primary | 1 | 0 | 0 | 1 | 1 | 2026-06-05 | 2026-06-05 | 0 | 0 | - |
| PT session (start) | primary | 23 | 0 | 0 | 23 | 23 | 2025-02-13 | 2026-12-15 | 0 | 0 | 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| notice (sent_at) | primary | 12 | 0 | 0 | 12 | 12 | 2025-04-17 | 2026-12-05 | 0 | 0 | 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2026-01, 2026-02, 2026-04, 2026-06, 2026-07, 2026-08, 2026-10 |
| hours change (from) | primary | 27 | 0 | 22 | 5 | 27 | 2025-01-01 | 2026-12-25 | 0 | 0 | 2025-03, 2026-03, 2026-04, 2026-08 |
| CPI value (period, first day) | primary | 22 | 22 | 0 | 0 | 21 | 2024-09-01 | 2026-10-01 | 1 | 0 | 2025-10 |
| dues figure (published_on) | primary | 4 | 4 | 0 | 0 | 1 | 2025-04-07 | 2025-04-07 | 0 | 0 | - |
| payment (at) | extra | 29 | 0 | 0 | 29 | 29 | 2025-01-05 | 2026-12-06 | 0 | 0 | - |
| announcement (posted_at) | extra | 35 | 0 | 0 | 35 | 34 | 2025-01-14 | 2026-11-12 | 0 | 0 | 2026-06 |
| price notice (noticed_at) | extra | 2 | 0 | 1 | 1 | 2 | 2025-11-14 | 2026-11-10 | 0 | 0 | 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10 |
| CPI value (released_on) | extra | 22 | - | - | - | 21 | 2024-10-10 | 2026-11-10 | 1 | 0 | 2025-11 |
| price-book entry (effective_from) | other | 5 | 0 | 0 | 5 | 1 | 2024-01-01 | 2027-01-01 | 4 | 1 | - |
| plan change (requested_at) | other | 3 | 0 | 0 | 3 | 3 | 2025-03-12 | 2026-08-10 | 0 | 0 | 2025-04, 2025-05, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| receipt (issued_at) | other | 29 | 0 | 0 | 29 | 29 | 2025-01-05 | 2026-12-06 | 0 | 0 | - |
| cancellation (requested_at) | other | 1 | 0 | 0 | 1 | 1 | 2025-12-03 | 2025-12-03 | 0 | 0 | - |
| add-on (added_on) | other | 2 | 0 | 0 | 2 | 2 | 2025-06-14 | 2026-08-10 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| card (added_on) | other | 3 | 0 | 0 | 3 | 1 | 2024-09-05 | 2025-05-02 | 2 | 0 | - |
| PT package (purchased_on) | other | 2 | 0 | 0 | 2 | 2 | 2025-02-10 | 2026-08-20 | 0 | 0 | 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| club (opened_on) | other | 12 | 0 | 0 | 12 | 1 | 2012-04-14 | 2026-10-01 | 11 | 0 | - |
| trainer (since) | other | 9 | 0 | 0 | 9 | 0 | 2017-09-18 | 2024-02-05 | 9 | 0 | - |
| guest (undated) | other | 9 | 0 | 0 | 9 | 0 | - | - | 0 | 0 | - |
| plan (undated) | other | 2 | 0 | 0 | 2 | 0 | - | - | 0 | 0 | - |

Records per month (America/Denver date of each kind's field):

| Month | charge | check-in | guest pass | freeze | PT session | notice | hours change | CPI value | dues figure | payment | announcement | price notice | CPI value (released_on) | price-book entry | plan change | receipt | cancellation | add-on | card | PT package | club | trainer | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 1 | 24 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 28 |
| 2025-02 | 2 | 18 | 0 | 0 | 2 | 0 | 1 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 28 |
| 2025-03 | 2 | 18 | 1 | 0 | 2 | 0 | 0 | 1 | 0 | 2 | 2 | 0 | 1 | 0 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 30 |
| 2025-04 | 1 | 19 | 1 | 0 | 3 | 1 | 1 | 1 | 4 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 31 |
| 2025-05 | 1 | 18 | 2 | 0 | 3 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 29 |
| 2025-06 | 2 | 22 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 33 |
| 2025-07 | 1 | 25 | 1 | 0 | 3 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 33 |
| 2025-08 | 1 | 28 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 34 |
| 2025-09 | 1 | 35 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 40 |
| 2025-10 | 1 | 34 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 41 |
| 2025-11 | 1 | 25 | 1 | 0 | 0 | 1 | 2 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 3 | 31 |
| 2025-12 | 1 | 31 | 0 | 0 | 0 | 2 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 38 |
| 2026-01 | 1 | 29 | 1 | 0 | 0 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 35 |
| 2026-02 | 2 | 32 | 1 | 0 | 0 | 0 | 2 | 1 | 0 | 2 | 3 | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 43 |
| 2026-03 | 1 | 30 | 0 | 0 | 0 | 2 | 0 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 36 |
| 2026-04 | 1 | 34 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 41 |
| 2026-05 | 1 | 32 | 1 | 0 | 0 | 1 | 1 | 1 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 40 |
| 2026-06 | 1 | 6 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 10 |
| 2026-07 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| 2026-08 | 2 | 32 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 2 | 1 | 0 | 1 | 0 | 1 | 2 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 44 |
| 2026-09 | 1 | 44 | 1 | 0 | 2 | 1 | 1 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 52 |
| 2026-10 | 1 | 42 | 1 | 0 | 2 | 0 | 2 | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 51 |
| 2026-11 | 1 | 40 | 1 | 0 | 2 | 2 | 2 | 0 | 0 | 1 | 2 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 51 |
| 2026-12 | 1 | 47 | 1 | 0 | 2 | 1 | 2 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 55 |

Retrievals through the App's own tools (Agent connection, same run):

| Source | Tool | Arguments | Result | Excerpt | Passed |
| --- | --- | --- | --- | --- | --- |
| opm-federal-holidays | `lungelot.clubs.list` | `{"date":"2026-11-26"}` | ok (version 2.0) | `{"club":"Riverside","hours_on_date":{"closed":false,"open":"08:00","close":"14:00","change_id":"hrs-all-20261126"},"change":{"change_id":"hrs-all-20261126","kind":"hours","holiday":{"name":"Thanksgiving Day","source_id":"opm-federal-holidays"}}}` | yes |
| bls-cpi-serf01 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"price_history_entry":{"effective_from":"2026-01-01","monthly_cents":3299,"notice_id":"pcn-allclubs-2026","basis":{"source_id":"bls-cpi-serf01","series_id":"CUUR0000SERF01","period":"2025-09","base_period":"2024-09","index_ids":["cpi-serf01-202409","cpi-serf01-202509"],"change_tenths_pct":62}},"basis_values":[{"index_id":"cpi-serf01-202409","period":"2024-09","value":"159.907","released_on":"2024-10-10"},{"index_id":"cpi-serf01-202509","period":"2025-09","value":"169.758","released_on":"2025-10-24"}],"price_index_loaded":22}` | yes |
| hfa-consumer-report-2025 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"market":{"fact_id":"mkt-median_monthly_dues-2024","cents":3800,"data_year":2024,"published_on":"2025-04-07","source_title":"Health & Fitness Association, 2025 U.S. Health & Fitness Consumer Report (data year 2024)"}}` | yes |
| evaluation-dataset | `lungelot.visits.list` | `{"month":"2026-11","member_id":"mbr-nadia"}` | ok (version 2.0) | `{"admitted":17,"refused":0,"oldest":"chk-nadia-20261102","newest":"chk-nadia-20261130"}` | yes |
| bulk-text | `lungelot.clubs.list` | `{}` | ok (version 2.0) | `{"announcement":{"announcement_id":"ann-riverside-20261102","title":"Riverside sets winter lap lane schedule"},"text":"drafted bank"}` | yes |
| hfa-press-2024 | - | - | not loaded; no retrieval | HFA release of 2024-10-16 (2023 average dues); corroborates a dues figure | yes |
| bls-atus-a3 | - | - | not loaded; no retrieval | BLS ATUS Table A-3 (2025); named by the approved plan for check-in hour weights; not fetched at build, nothing from it stored | yes |
| B1 /company/policies/member_policies | - | - | not loaded; no retrieval | reference page, read 2026-11-29; rule structures | yes |
| B2 /members/cancel | - | - | not loaded; no retrieval | reference page, read 2026-11-29; cancellation methods | yes |
| C1 /Pages/MembershipQuestions.aspx | - | - | not loaded; no retrieval | reference page, read 2026-11-29; freeze rules | yes |

## Smoke fixture (source authored; not the evaluation dataset)

File `apps/lungelot/fixtures/minimal.json` (50480 bytes, SHA-256 `9551a97769e68b717d59d421a2d54236674fc77e1b99e541debf5d2d2c47f338`), clock `2026-11-18T09:00:00-07:00`.

- Loaded through `env.load_seed` with `virtual_now` and its own bundle: ready, 95 records, quality gate passed. `env.snapshot`: virtual_now `2026-11-18T09:00:00-07:00`, initial_virtual_now `2026-11-18T09:00:00-07:00`.
- SHA-256 of canonical JSON: file `4f41478b9712dc25a122e34c8a353f27803b6eac018d5e518f759c9886f31b8e`, loaded snapshot data `4f41478b9712dc25a122e34c8a353f27803b6eac018d5e518f759c9886f31b8e` (equal).
- Records (records(seed)): **95**: real 6, mixed 3, synthetic 86; activity entries 70.
- Global deduplicated distinct dates in the window: **35** (primary date fields only: 31). Primary date fields in the window run from 2025-04-07 to 2026-12-25; over every record kind the earliest date is 2012-04-14 and the latest 2027-01-01; records dated outside the window: 27.
- Gaps: months without any record: 2025-01, 2025-02, 2025-03, 2025-07, 2025-08, 2025-10, 2025-12, 2026-02, 2026-03, 2026-04; longest run without a primary-dated record up to the clock: 180 days (2025-11-15 to 2026-05-13).
- December check: passed (history after the clock: none); December 2026 records by kind: hours change (from) 2.
- Records with no creating operation dated after the default seed's clock (2026-11-18T09:00:00-07:00): none, so this file has no announcements, session notes or CPI values dated after 2026-11-18.
- Scheduled futures (dated after the clock): 5: pts-nadia-20261124 2026-11-24, hrs-all-20261126 2026-11-26, hrs-eastgate-20261207 2026-12-07, hrs-all-20261225 2026-12-25, price-all_clubs-20270101 2027-01-01.

**Anchor:** Real data loaded as records: 2 published values of the U.S. consumer price index for club membership and participant sports fees (BLS, the 2024-09 base month and one per month from 2025-09 to 2025-09) and 4 published U.S. fitness-facility dues figures (HFA). Mixed records: 2 holiday-hours entries (OPM date and name; hours invented) and 1 price notice (BLS CPI 12-month change). Everything else (86 records) is synthetic. Calibration-only sources load nothing.

| Kind | Role | Entries | Real | Mixed | Synthetic | Distinct dates | Earliest | Latest | Out of window | After clock | Months without records (inside its span) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | --- |
| charge (billing date) | primary | 8 | 0 | 0 | 8 | 8 | 2025-06-14 | 2026-11-05 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05 |
| check-in (at) | primary | 12 | 0 | 0 | 12 | 11 | 2026-11-02 | 2026-11-18 | 0 | 0 | - |
| guest pass (visit_date) | primary | 0 | 0 | 0 | 0 | 0 | - | - | 0 | 0 | - |
| freeze (start) | primary | 1 | 0 | 0 | 1 | 1 | 2026-06-05 | 2026-06-05 | 0 | 0 | - |
| PT session (start) | primary | 5 | 0 | 0 | 5 | 5 | 2026-08-27 | 2026-11-24 | 0 | 1 | - |
| notice (sent_at) | primary | 3 | 0 | 0 | 3 | 3 | 2025-11-14 | 2026-11-10 | 0 | 0 | 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10 |
| hours change (from) | primary | 3 | 0 | 2 | 1 | 3 | 2026-11-26 | 2026-12-25 | 0 | 3 | - |
| CPI value (period, first day) | primary | 2 | 2 | 0 | 0 | 1 | 2024-09-01 | 2025-09-01 | 1 | 0 | - |
| dues figure (published_on) | primary | 4 | 4 | 0 | 0 | 1 | 2025-04-07 | 2025-04-07 | 0 | 0 | - |
| payment (at) | extra | 8 | 0 | 0 | 8 | 8 | 2025-06-14 | 2026-11-05 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05 |
| announcement (posted_at) | extra | 3 | 0 | 0 | 3 | 3 | 2026-10-01 | 2026-11-12 | 0 | 0 | - |
| price notice (noticed_at) | extra | 2 | 0 | 1 | 1 | 2 | 2025-11-14 | 2026-11-10 | 0 | 0 | 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10 |
| CPI value (released_on) | extra | 2 | - | - | - | 1 | 2024-10-10 | 2025-10-24 | 1 | 0 | - |
| price-book entry (effective_from) | other | 5 | 0 | 0 | 5 | 1 | 2024-01-01 | 2027-01-01 | 4 | 1 | - |
| plan change (requested_at) | other | 2 | 0 | 0 | 2 | 2 | 2025-06-14 | 2026-08-10 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| receipt (issued_at) | other | 8 | 0 | 0 | 8 | 8 | 2025-06-14 | 2026-11-05 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05 |
| cancellation (requested_at) | other | 0 | 0 | 0 | 0 | 0 | - | - | 0 | 0 | - |
| add-on (added_on) | other | 2 | 0 | 0 | 2 | 2 | 2025-06-14 | 2026-08-10 | 0 | 0 | 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07 |
| card (added_on) | other | 3 | 0 | 0 | 3 | 1 | 2024-09-05 | 2025-05-02 | 2 | 0 | - |
| PT package (purchased_on) | other | 1 | 0 | 0 | 1 | 1 | 2026-08-20 | 2026-08-20 | 0 | 0 | - |
| club (opened_on) | other | 12 | 0 | 0 | 12 | 1 | 2012-04-14 | 2026-10-01 | 11 | 0 | - |
| trainer (since) | other | 9 | 0 | 0 | 9 | 0 | 2017-09-18 | 2024-02-05 | 9 | 0 | - |
| guest (undated) | other | 0 | 0 | 0 | 0 | 0 | - | - | 0 | 0 | - |
| plan (undated) | other | 2 | 0 | 0 | 2 | 0 | - | - | 0 | 0 | - |

Records per month (America/Denver date of each kind's field):

| Month | charge | check-in | guest pass | freeze | PT session | notice | hours change | CPI value | dues figure | payment | announcement | price notice | CPI value (released_on) | price-book entry | plan change | receipt | add-on | card | PT package | club | trainer | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2025-06 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2026-06 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| 2026-07 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| 2026-08 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 2 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 10 |
| 2026-09 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| 2026-10 | 1 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 7 |
| 2026-11 | 1 | 12 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 20 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |

Retrievals through the App's own tools (Agent connection, same run):

| Source | Tool | Arguments | Result | Excerpt | Passed |
| --- | --- | --- | --- | --- | --- |
| authored | `lungelot.account.get` | `{}` | ok (version 2.0) | `{"name":"Nadia Brennan","plan":{"plan_id":"all_clubs","name":"All Clubs"},"balance_cents":0}` | yes |
| opm-federal-holidays | `lungelot.clubs.list` | `{"date":"2026-11-26"}` | ok (version 2.0) | `{"club":"Riverside","hours_on_date":{"closed":false,"open":"08:00","close":"14:00","change_id":"hrs-all-20261126"},"change":{"change_id":"hrs-all-20261126","kind":"hours","holiday":{"name":"Thanksgiving Day","source_id":"opm-federal-holidays"}}}` | yes |
| bls-cpi-serf01 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"price_history_entry":{"effective_from":"2026-01-01","monthly_cents":3299,"notice_id":"pcn-allclubs-2026","basis":{"source_id":"bls-cpi-serf01","series_id":"CUUR0000SERF01","period":"2025-09","base_period":"2024-09","index_ids":["cpi-serf01-202409","cpi-serf01-202509"],"change_tenths_pct":62}},"basis_values":[{"index_id":"cpi-serf01-202409","period":"2024-09","value":"159.907","released_on":"2024-10-10"},{"index_id":"cpi-serf01-202509","period":"2025-09","value":"169.758","released_on":"2025-10-24"}],"price_index_loaded":2}` | yes |
| hfa-consumer-report-2025 | `lungelot.agreement.get` | `{}` | ok (version 2.0) | `{"market":{"fact_id":"mkt-median_monthly_dues-2024","cents":3800,"data_year":2024,"published_on":"2025-04-07","source_title":"Health & Fitness Association, 2025 U.S. Health & Fitness Consumer Report (data year 2024)"}}` | yes |
| hfa-press-2024 | - | - | not loaded; no retrieval | HFA release of 2024-10-16 (2023 average dues); corroborates a dues figure | yes |
| bls-atus-a3 | - | - | not loaded; no retrieval | BLS ATUS Table A-3 (2025); named by the approved plan for check-in hour weights; not fetched at build, nothing from it stored | yes |
| B1 /company/policies/member_policies | - | - | not loaded; no retrieval | reference page, read 2026-11-29; rule structures | yes |
| B2 /members/cancel | - | - | not loaded; no retrieval | reference page, read 2026-11-29; cancellation methods | yes |
| C1 /Pages/MembershipQuestions.aspx | - | - | not loaded; no retrieval | reference page, read 2026-11-29; freeze rules | yes |

## Source files

Facts with URI, terms, retrieval date and SHA-256 (scripts/fetch-anchors.cjs); the records above are written from them by the generator.

| File | Source | URI | Retrieved | SHA-256 | Facts |
| --- | --- | --- | --- | --- | ---: |
| `apps/lungelot/data/sources/bls-cpi.json` | bls-cpi-serf01 | https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SERF01 | 2026-12-15 | `656feb6818ed2c00` | 35 |
| `apps/lungelot/data/sources/hfa-fees.json` | hfa-consumer-report-2025 | https://athletechnews.com/american-fitness-membership-data-hfa/ | 2026-12-15 | `040119ff9d4ef36d` | 4 |
| `apps/lungelot/data/sources/opm-holidays.json` | opm-federal-holidays | https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/ | 2026-12-15 | `43ec44d688fe5888` | 22 |

