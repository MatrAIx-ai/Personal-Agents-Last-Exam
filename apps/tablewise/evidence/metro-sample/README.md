# OpenTable availability in three other US cities

This [research sample](availability.json) compares measurements for two and four guests in San Francisco, New York and Chicago. It sits outside the Los Angeles seed. Tablewise never uses these observations to create restaurants or bookable times.

**Credit** — [SnagRes Reservation Availability Dataset](https://snagres.com/data), [SnagRes](https://snagres.com/), read December 29, 2026 UTC. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). We selected the rows that SnagRes labels `opentable` in these three cities, retained common fields, converted numeric strings to integers, preserved missing values as `null` and standardized the measurement date field. See the [publisher's methodology](https://snagres.com/methodology).

## Coverage by source

| Source | Measurement dates in 2026 | San Francisco | New York | Chicago | Restaurants |
| --- | --- | ---: | ---: | ---: | ---: |
| [Pinned GitHub CSV](https://github.com/junnam586/snagres-reservation-dataset/blob/1aae5f757e7e0ef951684d877810b3f161de5620/data/availability.csv) | Sep 14 | 25 | 9 | 0 | 34 |
| [Publisher CSV](https://snagres.com/snagres-availability.csv) | Nov 16 to Dec 26 | 34 | 10 | 25 | 69 |

- The [GitHub snapshot](https://github.com/junnam586/snagres-reservation-dataset/tree/1aae5f757e7e0ef951684d877810b3f161de5620) was committed September 15, 2026. Its `measured_through` becomes `measured_on`. It covers only New York and San Francisco. We omitted weekday summaries, release claims and historical time ranges.
- The publisher CSV was last modified December 29 at 05:16 UTC and retrieved at 06:23 UTC. It changes over time. Measurement dates vary by restaurant, with 50 measured on December 26 and 14 on November 16. Graciela has no four-person value.
- All 34 earlier restaurant slugs reappear in the later extract. The key is the pair `(slug, measured_on)`. Adding restaurant or check counts across snapshots would double-count overlapping observations. SnagRes may revise its labels. For example, RT Bistro's neighborhood changed between snapshots. A slug identifies a SnagRes listing and cannot verify an OpenTable branch by itself.

## Reading an observation

The fields `open_pct_party_of_2` and `open_pct_party_of_4` give the percentage of dates in the visible booking window with at least one table at the last check. For example, the December 26 record for Angler reports 70% for two over a 30-day window. That corresponds to roughly 21 dates with an opening. It says nothing about which dates or whether dinner was available. A zero records no opening at the check. A missing value means unknown.

`window_days` gives the observed calendar depth. `date_checks` counts checks of a date for a party size at a moment. These figures cannot establish current availability, individual time slots, seat counts, service hours, results for eight guests, or citywide coverage. SnagRes selected hard-to-book restaurants. Names, neighborhoods, cuisines and platform assignments are its labels. These extracts lack official restaurant IDs, street addresses and coordinates. For historical analysis, use only observations available by the relevant date.

## Offline verification

Supply the two original CSVs in the order shown above, retaining their original bytes and line endings. The [script](replay.py) checks both SHA-256 digests before accepting their rows and rejects conflicting records with the same key. It uses only the Python standard library and never connects to a service. The exact input digests, source dates and URLs are in [availability.json](availability.json). The publisher URL can now serve a newer version, which fails the digest check.

Run these commands in this directory. The first compares the complete extract byte for byte. The second writes a replay to standard output.

```sh
python3 replay.py "$GITHUB_CSV" "$PUBLISHER_CSV" --check
python3 replay.py "$GITHUB_CSV" "$PUBLISHER_CSV"
```
