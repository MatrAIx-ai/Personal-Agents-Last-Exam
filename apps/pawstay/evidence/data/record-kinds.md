# Record kinds for PawStay, mirroring Rover

Seed `fixtures/dataset.json` covers January 2025 through December 2026 in Etc/UTC. The availability projection covers January and February 2027. No source collection has occurred.

[Agreed revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7826504080) · [Manifest](real-data.json) · [Record labels](labels.json) · [Checker output](real-data-report.md) · [HTML](real-data-report.html)

**Evidence check failed.** The default seed has 499 records, all authored. No public listing was imported. Household history is simulated, including the earlier months. No observation has been backfilled. The six early scenarios reuse a subset of this simulation and are excluded from the default-seed count.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| providers | Yes | No | authored | 0 | 6 | 0 / 0 / 0 / 6 | Fictional prices, aliases, areas, household features and policy windows exercise different care constraints and the four deadlines. |
| usage | Yes, available dates | Yes | authored | 0 | 12 | 0 / 0 / 0 / 12 | One fictional block per sitter per month for January and February 2027. Individual guest identities and occupancy are private. |
| pets | No | No | authored | 0 | 2 | 0 / 0 / 0 / 2 | Household profiles require account access. |
| care_revisions | No | No | authored | 0 | 48 | 0 / 0 / 0 / 48 | Private instructions vary by dog and stay. |
| requests | No | No | authored | 0 | 2 | 0 / 0 / 0 / 2 | Private household enquiries. |
| offers | No | No | authored | 0 | 2 | 0 / 0 / 0 / 2 | Individual quotations. |
| bookings | No | No | authored | 0 | 47 | 0 / 0 / 0 / 47 | The household's reservation history. |
| care_responses | No | No | authored | 0 | 0 | 0 / 0 / 0 / 0 | Provider replies to private instructions. |
| handovers | No | No | authored | 0 | 0 | 0 / 0 / 0 / 0 | Private arrival and departure evidence. |
| activity | No | No | authored | 0 | 331 | 0 / 0 / 0 / 331 | Household ledger, January 2025 through December 2026. |
| charges | No | No | authored | 0 | 47 | 0 / 0 / 0 / 47 | Individual transactions. |
| notices | No | No | authored | 0 | 2 | 0 / 0 / 0 / 2 | Account messages. |

## Public source status

The [reviewer's Seattle search](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7787302408) reported 2,441 results on December 14. On December 17 both public page checks encountered [access checks](../layout/reference.json). Successful listing pages, records collected and raw listing files each total zero. There is no collection date, raw corpus, distribution, or raw-name scan to report. The published six are fixtures chosen for compatibility, price and policy tests. Each area has one sitter and each policy group has one or two. These small filter groups do not represent Seattle. Neither public kind has a collection manifest or raw files to hash. The checker drew no real examples for side-by-side review. The default JSON is 188,891 bytes before transport and passes the 2 MiB seed request limit in an actual Infra load.

A permitted export or other documented right to use listing facts is needed. Keep source identities outside Git. Measure the eligible population, sample across nightly price, area and policy within the transport limit, replace identifiers and names, coarsen locations, rewrite text and remove contact details, profile URLs and source photos. Keep real, mixed and filled data distinct. Run the upstream collection statistics and leak scan on the private inputs before shipping an updated seed. The [nine generated images](../README.md#images-and-responsive-views) are original illustrations distributed under MIT to the extent of contributor rights.

From the repository root with [upstream tools](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5/skills/env/skills/env-real-data) in `$TOOLS`:

```sh
node apps/pawstay/scripts/dataset.cjs --check
python "$TOOLS/scripts/check_real_data.py" --app apps/pawstay --html /tmp/pawstay-data.html
```

The expected exit code is 1 until the public kinds have source dates, collection statistics and a clean scan.
