# Forecourt record kinds

[Generated report](real-data-report.md) · [HTML](real-data-report.html) · [Monthly totals](monthly.json) · [24 individual sample checks](monthly-audit.md) · [Original CSV verification](registration-audit.json)

| Kind | Public | Time sensitive | Basis | Local rows | Loaded rows | Real / mixed / filled / synthetic |
| --- | --- | --- | --- | ---: | ---: | --- |
| Listings | Yes | Yes | Victoria DTP registration groups and dated grade prices | 907 groups | 3,848 | 0 / 81 / 3,300 / 467 |
| Accounts | No | No | One fictional balance and optional original order per episode | — | 96 | 0 / 0 / 0 / 96 |
| Offers | No | No | Specific buyer terms, including direct and original-order routes | — | 6,725 | 0 / 0 / 0 / 6,725 |
| Holds | No | No | Private VIN locks and receipt states | — | 106 | 0 / 0 / 0 / 106 |
| Ledger | No | No | Temporary freezes and their returns | — | 107 | 0 / 0 / 0 / 107 |

The public rows are simulated stock. No observation establishes live dealer availability. An exact dated match to model code, grade code, paint and year qualifies as a sourced **configuration**. In the December collection month, matched configurations with a scenario date no later than collection are labelled mixed. The same reconstruction for earlier periods or later synthetic episodes is labelled filled with its precise source locator. Without an eligible match the row is synthetic even if its trim price has a factual baseline. The 907 groups describe aggregated Victorian registrations. The ratio of listings to source groups can exceed 100% because a group can support multiple independent episodes.

[The coverage report](../coverage.json) counts the records already published at each opening, so it excludes 96 scheduled listings. The real-data report counts everything loaded, including those rows. Its synthetic and mixed/filled labels apply to stock. The term mixed in the coverage report refers only to the configuration. Private fields are projections. For example, the offers projection carries the account-specific offer ID, opening date and frozen amount, while the full terms remain in each replayable episode. The [exporter](../../data/export-evidence.cjs) checks the complete seed against the Infra snapshot hash before projecting it. The [96 seed projections](seeds/) are indexed by Sydney date in the [manifest](real-data.json).

## Review notes

- The original product did not return a usable count. Its public Australian inventory responded with HTTP 403. No figure was inferred from that response. There is no verified historical Sydney listing feed.
- The reference share falls below the 80% advisory level in January through April 2025 and December 2026. Earlier files only become eligible after release, the updated Model Y enters this simulation in April and December includes two episodes after the original registration collection day. The generator retains the actual coverage gaps. The 31-day freshness warnings reflect historical replay clocks.
- The three sampled images compare credited source CSV lines and their projected listings. The current draw covers the 9 December 2026 episode, including [F42](examples/20261209-F42.png), [F07](examples/20261209-F07.png) and [F36](examples/20261209-F36.png).
- No private source identifiers were collected. The collection helper scanned zero such terms. The checker independently scanned the projected seed fields. Source URLs, file hashes and permitted uses are recorded in [the catalogue extract](../../data/registration.json), [the published price table](../../data/prices.json) and [the dataset manifest](../../contribution/dataset.json).
- The monthly sample records agent-assisted case review. Human acceptance remains outstanding.
