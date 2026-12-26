# Record kinds for PawStay, mirroring Rover

Seed `fixtures/dataset.json` covers January 2025 through December 2026 in Etc/UTC. The availability projection covers January and February 2027. No directory records were collected.

[Agreed revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7826504080) · [Manifest](real-data.json) · [Record labels](labels.json) · [Checker output](real-data-report.md) · [HTML](real-data-report.html)

**Evidence check failed.** The default seed has 661 records, all authored. No public listing was imported. Household history is simulated, including the earlier months. No observation has been backfilled. The six early scenarios reuse a subset of this simulation and are excluded from the default-seed count.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| providers | Yes | No | authored | 0 | 60 | 0 / 0 / 0 / 60 | Fictional prices, aliases, areas, reputation summaries, household features and policy windows exercise different care constraints and the four deadlines. |
| usage | Yes, available dates | Yes | authored | 0 | 120 | 0 / 0 / 0 / 120 | One fictional block per sitter per month for January and February 2027. Individual guest identities and occupancy are private. |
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

On December 22 a signed-out browser opened [the public search](https://www.rover.com/search/?location=Seattle%2C%20WA&service_type=overnight-boarding&pet_type=dog) and one linked profile for [layout review](../layout/README.md). The two local MHTML archives were used only to measure layout. Zero directory pages were ingested and zero records selected. No listing source, collection timestamp, raw directory corpus, or corresponding identifier scan exists. The checker drew no examples. Neither the [robots rules](https://www.rover.com/robots.txt) nor the [terms, §§4.1 and 14.1](https://www.rover.com/terms/tos/) provided a documented grant to redistribute a directory in this repository. We imported no names, photographs, personal contacts, addresses or review text.

| Comparison | Product | App |
| --- | ---: | ---: |
| Seattle boarding on Dec 14, [reviewer count](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7787302408) | 2,441 | 0 real |
| First page seen on Dec 22 | 20 visible | 20 simulated per city |
| Cedar Bay, Juniper Falls and Maple Sound | No corresponding real queries | 60 simulated total |

The standard report places the whole simulated seed next to the earlier market count. The two are different populations. The [fixture generator](../../scripts/directory.cjs) retains the original six scenarios and adds test profiles. Per city each neighborhood, ZIP and policy has five examples. Each price band and each resident-dog and sleeping-space value has at least five. [Counts](filter-counts.json) exclude dynamic availability and the personal shortlist. Only individual filter values have this guarantee. The default file is 249,241 bytes. The actual serialized Infra load including bundle and JSON-RPC envelope was 186,272 bytes against 2,097,152 allowed.

The [agreed revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7971664511) requires published facts when permitted. Preserve prices, terms, geography, calendars, home facts and aggregate reputation. Replace display names where needed, never expand initials, rewrite expressive descriptions, omit personal contacts and keep household records private and simulated. Record the rights basis and run upstream collection statistics and the private-identifier scan on the permitted inputs before shipping. [Image provenance](../README.md#images-and-responsive-views).

From the repository root with [upstream tools](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a5d737b532bbe3713d831ac755a0a163953011ff/skills/env/skills/env-real-data) in `$TOOLS`:

```sh
node apps/pawstay/scripts/dataset.cjs --check
python "$TOOLS/scripts/check_real_data.py" --app apps/pawstay --html /tmp/pawstay-data.html
```

The expected exit code is 1 until the public kinds have source dates, collection statistics and a clean scan.
