# Spot check of encoded rules

Samples are deterministic: the 30 rules whose SHA-256 of `rule_id` sorts first (`node dev/spot-sample.cjs register` and `node dev/spot-sample.cjs pamphlet`). Each was compared with the source text it was parsed from: the filing in the Washington State Register for emergency rules, and the Washington Sport Fishing Rules edition for pamphlet rules. Checked on 2026-12-28 against the seed built from the raw sources of that day.

## Emergency rules from the Register: 29 of 30 correct

| # | Rule | WSR | Waters | Species | Action | Effective | Result |
|---|---|---|---|---|---|---|---|
| 1 | wsr-26-12-018-00l-1b-r2 | 26-12-018 | ma-5 | sockeye | retention_change {"retain":false} | 2026-07-01 to 2026-07-13 (excl.) | ok |
| 2 | wsr-26-08-034-00y-1a | 26-08-034 | ma-5 | pacific_halibut | open | 2026-04-02 to 2026-07-01 (excl.) | ok |
| 3 | wsr-26-10-033-00z-4a | 26-10-033 | ma-5 | pacific_halibut | open | 2026-04-30 to 2026-07-01 (excl.) | ok |
| 4 | wsr-26-15-087-00p-1a | 26-15-087 | ma-5 | salmon | open | 2026-07-18 to 2026-08-01 (excl.) | ok |
| 5 | wsr-26-11-044-00j-1c | 26-11-044 | ma-8-2 | salmon | open {"days_of_week":[5,6]} | 2026-05-22 to 2026-07-16 (excl.) | ok (Friday/Saturday; the single closed Saturday June 6 is not modelled) |
| 6 | wsr-26-19-093-00w-1-r1 | 26-19-093 | ma-8-2 | chinook | retention_change {"retain":false} | 2026-09-21 to 2026-09-26 (excl.) | ok |
| 7 | wsr-25-10-003-00l-1b | 25-10-003 | ma-5 | salmon | open {"daily_limit":2} | 2025-04-25 to 2025-05-01 (excl.) | ok |
| 8 | wsr-26-16-056-00s-1-r1 | 26-16-056 | ma-7 | chum | retention_change {"retain":false} | 2026-08-06 to open | ok |
| 9 | wsr-26-12-001-00k-1a-r2 | 26-12-001 | ma-11 | chinook | retention_change {"marked_only":true} | 2026-06-01 to 2026-07-01 (excl.) | ok |
| 10 | wsr-25-05-052-00j-3b-r2 | 25-05-052 | ma-11 | chum | retention_change {"retain":false} | 2025-04-02 to 2025-05-01 (excl.) | ok |
| 11 | wsr-26-12-018-00l-2a-r3 | 26-12-018 | ma-6 | chinook | retention_change {"marked_only":true} | 2026-07-01 to 2026-07-13 (excl.) | ok |
| 12 | wsr-25-14-050-00r-2a-r4 | 25-14-050 | ma-6 | coho | retention_change {"marked_only":true} | 2025-07-01 to 2025-07-17 (excl.) | ok |
| 13 | wsr-25-13-062-00t-4 | 25-13-062 | ma-11 | dungeness_crab | open {"days_of_week":[0,1]} | 2025-07-06 to 2025-09-02 (excl.) | ok |
| 14 | wsr-25-14-050-00r-1 | 25-14-050 | ma-5 | salmon | open {"daily_limit":2} | 2025-07-01 to 2025-07-17 (excl.) | ok |
| 15 | wsr-26-20-016-00p-1 | 26-20-016 | w-north-fork-stillaguamish-river | all | close | 2026-10-01 to 2026-11-02 (excl.) | ok after fix (North Fork; reach applied to the whole fork) |
| 16 | wsr-25-05-052-00j-2b-r1 | 25-05-052 | ma-10 | chinook | retention_change {"marked_only":true} | 2025-04-02 to 2025-05-01 (excl.) | ok |
| 17 | wsr-25-05-052-00j-2b | 25-05-052 | ma-10 | salmon | open {"daily_limit":2,"days_of_week":[3,4,5,6]} | 2025-04-02 to 2025-05-01 (excl.) | ok |
| 18 | wsr-25-13-062-00t-3 | 25-13-062 | ma-10 | dungeness_crab | open {"days_of_week":[0,1]} | 2025-07-06 to 2025-09-02 (excl.) | ok (Sundays and Mondays, as filed) |
| 19 | wsr-26-16-004-00q-1-r4 | 26-16-004 | ma-7 | coho | retention_change {"marked_only":true} | 2026-07-26 to 2026-07-28 (excl.) | ok |
| 20 | wsr-26-13-102-00w-3 | 26-13-102 | ma-10 | dungeness_crab | open {"days_of_week":[0,1]} | 2026-07-05 to 2026-09-08 (excl.) | ok |
| 21 | wsr-25-09-029-00k-3a-r1 | 25-09-029 | ma-11 | chinook | retention_change {"marked_only":true} | 2025-04-09 to 2025-05-01 (excl.) | ok |
| 22 | wsr-25-05-052-00j-3a | 25-05-052 | ma-11 | salmon | close | 2025-03-16 to 2025-04-02 (excl.) | ok |
| 23 | wsr-25-14-001-00q-1a-r1 | 25-14-001 | ma-11 | chum | retention_change {"retain":false} | 2025-06-20 to 2025-07-01 (excl.) | ok |
| 24 | wsr-25-05-052-00j-2a | 25-05-052 | ma-10 | salmon | close | 2025-03-16 to 2025-04-02 (excl.) | ok |
| 25 | wsr-25-17-024-00z-1-r3 | 25-17-024 | ma-5 | sockeye | retention_change {"retain":false} | 2025-08-13 to 2025-08-16 (excl.) | ok |
| 26 | wsr-26-12-018-00l-1a | 26-12-018 | ma-5 | salmon | open | 2026-07-01 to 2026-07-13 (excl.) | error: odd days of the month only, not modelled (opens every day) |
| 27 | wsr-25-13-007-00w-5a | 25-13-007 | ma-5 | pacific_halibut | open | 2025-06-09 to 2025-07-01 (excl.) | ok |
| 28 | wsr-26-13-102-00w-7 | 26-13-102 | ma-13 | dungeness_crab | close | 2026-07-02 to 2026-09-29 (excl.) | ok |
| 29 | wsr-26-17-050-00v-1-r1 | 26-17-050 | ma-11 | chum | retention_change {"retain":false} | 2026-08-15 to 2026-10-01 (excl.) | ok |
| 30 | wsr-25-10-003-00l-1b-r2 | 25-10-003 | ma-5 | chinook | retention_change {"marked_only":true} | 2025-04-25 to 2025-05-01 (excl.) | ok |

Errors found in earlier rounds of this check and fixed in `dev/wsr.cjs` before this sample: weekday lists such as "on Thursdays, Fridays, Saturdays, Sundays, and Mondays" were not read (crab openings applied every day); sub-area and definition headings ("Waters south of Ayock Point:", "Tulalip Terminal Area is defined as") were read as closures; sentence fragments ("on days open for halibut") were read as halibut openings; text after REPEALER leaked into summaries; dates inside the rule text ("Open August 16 through September 30") and limits written as words ("two (2)") were missed; "Stillaguamish River, North Fork" matched the main stem; items under a part of an area applied to the whole area.

Known limits that remain: parts of a marine area (for example Hood Canal north of Ayock Point) and odd/even-day openings are not modelled; river rules for a reach apply to the whole river or fork; 13 marine filings and 22 filings whose header was not read produce no rules (`evidence/data/wsr-parse.json`).

## Pamphlet rules: 30 of 30 match the source rows

| # | Rule | Water | Target | Season | Daily limit | Min. size | Keep | Limits | Result |
|---|---|---|---|---|---|---|---|---|---|
| 1 | pam-2025-26-lake-ki-1 | w-lake-ki | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok (checked against the PDF text lines) |
| 2 | pam-2025-26-kitsap-lake-1 | w-kitsap-lake | smallmouth_bass | Year-round | 15 | — | yes | own | ok |
| 3 | pam-2026-27-rapjohn-lake-1 | w-rapjohn-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 4 | ma9-pink-2025-26 | ma-9 | pink | Salmon seasons | 4 | — | yes | own | ok |
| 5 | pam-2025-26-stickney-lake-1 | w-stickney-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 6 | ma9-sockeye-2026-27 | ma-9 | sockeye | Salmon seasons | 2 | — | yes | own | ok |
| 7 | pam-2026-27-lake-roesiger-2 | w-lake-roesiger | game_fish | Year-round | — | — | yes | statewide | ok |
| 8 | pam-2025-26-panther-lake-snohomish-1 | w-panther-lake-snohomish | smallmouth_bass | Year-round | 15 | — | yes | own | ok |
| 9 | pam-2025-26-kitsap-lake-5 | w-kitsap-lake | game_fish | Year-round | — | — | yes | statewide | ok |
| 10 | pam-2025-26-crabapple-lake-1 | w-crabapple-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 11 | pam-2024-25-american-lake-3 | w-american-lake | trout | Year-round | 5 | — | yes | own | ok |
| 12 | pam-2025-26-carney-lake-3 | w-carney-lake | salmon | 4th Sat. in Apr.-Oct. 31 | — | — | yes | own | ok (checked against the PDF text lines) |
| 13 | pam-2025-26-mission-lake-3 | w-mission-lake | channel_catfish | 4th Sat. in Apr.-Oct. 31 | 10 | — | yes | own | ok (checked against the PDF text lines) |
| 14 | pam-2026-27-ohop-lake-4 | w-ohop-lake | channel_catfish | Year-round | 10 | — | yes | own | ok |
| 15 | pam-2026-27-clear-lake-2 | w-clear-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 16 | pam-2024-25-shady-lake-1 | w-shady-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 17 | pam-2024-25-lake-koeneman-2 | w-lake-koeneman | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | no | own | ok (checked against the PDF text lines) |
| 18 | pam-2025-26-lake-geneva-1 | w-lake-geneva | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 19 | pam-2024-25-chain-lake-3 | w-chain-lake | smallmouth_bass | Year-round | 15 | — | yes | own | ok |
| 20 | sw-lake-ebt-2026-27 | statewide lake | brook_trout | Year-round | — | — | yes | own | ok |
| 21 | pam-2025-26-bosworth-lake-1 | w-bosworth-lake | smallmouth_bass | 4th Sat. in Apr.-Oct. 31 | 15 | — | yes | own | ok |
| 22 | pam-2025-26-cottage-lake-5 | w-cottage-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok (checked against the PDF text lines) |
| 23 | pam-2024-25-kitsap-lake-2 | w-kitsap-lake | largemouth_bass | Year-round | 10 | — | yes | own | ok |
| 24 | pam-2024-25-chain-lake-7 | w-chain-lake | game_fish | Year-round | — | — | yes | statewide | ok |
| 25 | pam-2025-26-ohop-lake-3 | w-ohop-lake | largemouth_bass | Year-round | 10 | — | yes | own | ok |
| 26 | pam-2026-27-wagner-lake-1 | w-wagner-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 27 | pam-2024-25-silver-lake-1 | w-silver-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 28 | pam-2025-26-lake-armstrong-1 | w-lake-armstrong | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |
| 29 | pam-2024-25-chain-lake-4 | w-chain-lake | largemouth_bass | Year-round | 10 | — | yes | own | ok |
| 30 | pam-2026-27-silver-lake-1 | w-silver-lake | game_fish | 4th Sat. in Apr.-Oct. 31 | — | — | yes | statewide | ok |

The statewide rows (`sw-`) and Marine Area 9 rows (`ma9-`) were encoded by hand from pages 23-25 and 123 of the 2025-26 and 2026-27 editions. Lake rows (`pam-`) are parsed from the Westside Lakes special rules; the five marked rows were also compared with the PDF text lines directly. River special rules (by reach) are not encoded yet, so river rules read as unknown unless an emergency rule applies.
