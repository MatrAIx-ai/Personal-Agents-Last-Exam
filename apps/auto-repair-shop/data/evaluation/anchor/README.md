# Price anchor: two published price indexes

These two files are the only data in the package that was not written for it. They are real, published figures, kept exactly as they were retrieved, and they set one thing: how the fictional shop's price level moves between January 2025 and December 2026.

| File | Series | Title | Retrieved | SHA-256 |
| :--- | :--- | :--- | :--- | :--- |
| `CUUR0000SETD.json` | [CUUR0000SETD](https://data.bls.gov/timeseries/CUUR0000SETD) | Motor vehicle maintenance and repair in U.S. city average, all urban consumers, not seasonally adjusted | 2026-11-30T17:55:57-05:00 | `81145636e659c4bce749c075ed925e5f19c8daddaf9a5d3829a854eca6c463d6` |
| `CUUR0000SETC.json` | [CUUR0000SETC](https://data.bls.gov/timeseries/CUUR0000SETC) | Motor vehicle parts and equipment in U.S. city average, all urban consumers, not seasonally adjusted | 2026-11-30T17:56:52-05:00 | `7a9200c233a3f4feb919b0fe543e296307b121c67ee79139f9a10701bb1e604e` |

- **Publisher.** U.S. Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers (CPI-U), 1982-84 = 100.
- **How it was collected.** One request per series to the Bureau's public data API, version 2, without a registration key, for the years 2024 to 2026: `https://api.bls.gov/publicAPI/v2/timeseries/data/<series>?startyear=2024&endyear=2026`. Each file is the response body as received, byte for byte. `source.json` records the same facts for the generators.
- **What it holds.** Monthly index values from January 2024 through October 2026, the latest month published on the day of retrieval. October 2025 has no value: the response marks it "Data unavailable due to the 2025 lapse in appropriations". Nothing is filled in for it and no price list is set from it.
- **Reuse.** The Bureau states that everything it publishes is in the public domain and may be used without specific permission, and asks to be cited as the source: <https://www.bls.gov/bls/linksite.htm>. These files are not covered by the package's MIT licence; they are the Bureau's.

## How it is used

`dev/prices.cjs` reads the two files. The shop's catalog is written by hand at the price level of October 2026. The shop revises its price list on the first working day of January and of July, from the index of the November or May before, which is the latest month published by then. A list's price is the reference price times the index of the list's month over the index of October 2026, so the three earlier lists are cast back from the latest real value. Labor and sublet work follow the first series, parts the second.

| Price list | In force from | Index month | Maintenance and repair | Parts and equipment | Hourly labor rate |
| :--- | :--- | :--- | ---: | ---: | ---: |
| `2025-1` | 2025-01-02 | 2024-11 | 416.418 | 181.387 | $152.00 |
| `2025-2` | 2025-07-01 | 2025-05 | 426.264 | 183.402 | $155.50 |
| `2026-1` | 2026-01-02 | 2025-11 | 445.325 | 186.065 | $162.50 |
| `2026-2` | 2026-07-01 | 2026-05 | 452.383 | 187.247 | $165.00 |
| reference | | 2026-10 | 471.387 | 189.939 | $172.00 |

A line of an estimate is priced from the list in force on the day the estimate is issued. `tests/suite-evaluation.cjs` checks the hashes above, recomputes the hourly rates and a part's four prices from the files, and compares every catalog line of every estimate with the list of its day. [../coverage.md](../coverage.md) prints the same table from the files.

## What it is not

The indexes are national averages of what consumers paid. They say nothing about this shop, which does not exist, and no index value appears in a record of the App. No price list, labor rate, invoice or other record of a real shop is used anywhere in the package. Every record in the seed files remains synthetic; this anchor makes their price level over time follow a measured one instead of an invented one.
