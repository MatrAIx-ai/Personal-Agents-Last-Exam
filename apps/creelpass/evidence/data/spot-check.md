# Spot check of encoded rules

Samples are deterministic: the 30 rules whose SHA-256 of `rule_id` sorts first (`node dev/spot-sample.cjs register` and `node dev/spot-sample.cjs pamphlet`). Each was compared with the source text it was parsed from: the filing in the Washington State Register for emergency rules, and the Washington Sport Fishing Rules edition for pamphlet rules. Checked on 2026-12-28 against the seed built from the raw sources of that day.

## Emergency rules from the Register: replaced by a full audit

The first version checked a sample of 30 Register rules and marked 29 as correct. The implementation review of
2026-12-29 (PR #535) showed that the sample missed whole classes of errors: area ranges ("Marine Areas 5 through 10"
stored for Area 5 only; the sample's halibut rule for Area 5 was marked correct), items numbered "1)" (only the first
was kept), "Closed, except open for one day April 11", weekly windows (the Tulalip Terminal Area opening applied to all
of Area 8-2 every day) and odd days. The parser was rewritten (`dev/wsr.cjs`) and **every** filing with a rule for a
scoped water was read against its saved text: [`register-audit.md`](register-audit.md) lists all 70 filings and 385
rules. The review's cases are regression tests in `tests/rules.test.cjs`.

## Pamphlet rules: 30 of 30 match the source rows

This sample covers the lake special rules of the first version. Added for the review: Marine Areas 5-13 salmon seasons
by area, zone and division for the three editions, encoded by hand one line per printed row (`dev/marine-salmon.cjs`,
each area with its printed page), and the scoped rivers by reach (`dev/pamphlet.cjs` `parseRivers`; reaches and rows in
`pamphlet-parse.json`). The drawn example `examples/ms-2024-25-9-edmonds-public-fishing-pier-2-chinook.png` shows one
marine row beside the printed table, and `tests/rules.test.cjs` checks seasons in Areas 5, 6, 7, 8-1, 12 and 13.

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
