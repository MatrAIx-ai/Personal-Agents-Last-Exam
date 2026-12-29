# Termwatch data for the Wikidata exercise

[Evaluation seed](../../fixtures/evaluation.json) · [Source URLs and retrieval times](sources.json) · [Record labels and SHA-256](labels.json) · [Collection manifest](real-data.json) · [Coverage from MCP](coverage.json) · [PALE data check](real-data-report.md) · [HTML report](real-data-report.html)

Collected 28 December 2026 UTC. The history covers 1 January 2025 through 31 December 2026 inclusive. The catalogue is fixed. City names, QIDs and before/after values are as observed. All volunteers and decisions are fictional.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Places | Yes | Static for this exercise | `wd-places`, [Wikidata entities](https://www.wikidata.org/wiki/Special:EntityData/Q90.json) | 24 | 24 | 24 / 0 / 0 / 0 | QID and English display name |
| Selected revisions | Yes | Fixed historical facts | `wd-terms`, [revision metadata](https://www.mediawiki.org/wiki/API:Revisions) and [parent diff](https://www.mediawiki.org/wiki/API:Compare) | 385 | 360 | 0 / 360 / 0 / 0 | `actor` replaced on every row |
| Patrols | Local only, shared within the run | Simulated | `authored` | 0 | 99 | 0 / 0 / 0 / 99 | Fictional decisions, reviewers and times |
| Watch settings | Private | Simulated | `authored` | 0 | 23 | 0 / 0 / 0 / 23 | Fictional owner, choices and expiries |

[Binding](../../fixtures/binding.json) supplies one invented account, an owner and 31 peers. These names, rights, IDs, run policies and the virtual clock are configuration. They contribute no dates. The [smoke seed](../../fixtures/minimal.json) and example events are separate authored exercises. Public revision numbers and their parent IDs are links, including where a synthetic patrol references a revision. No source usernames, IP addresses, comments, private work histories or live patrol decisions are distributed.

## Sampling and verification

The entity query returned all 24 requested QIDs. A read-only walk of their histories from 2026-12-28 00:00 UTC back through 2025-01-01 returned 5,010 revisions. The single-term metadata filter recognized 1,015 candidates using the standard label or description add, set or remove prefix. These include repeated edits to the same term. The sample is intentionally balanced and cannot estimate site activity.

Start with [Paris, 11 November 2026](https://www.wikidata.org/wiki/Special:Diff/2567952526). Select at most one transition per QID, language and field. Prefer low counts by city and month, then less common dates, a mix of fields and enough examples of repeated languages. Break ties by SHA-256 of the decimal revision ID. For each selected candidate compare the parent ID and page IDs with the metadata. Require two matching field/language headers and exactly one pair of unambiguous values. Treat the spanning blank cell as absence. Exclude markup, links, contact-like strings and control characters. Of 393 comparisons, 8 were ambiguous. Of the remaining 385, 2 contained format controls and 23 usable comparisons were held back at the 360-edit cap. The result has 213 additions and 147 replacements. Test removal in the smoke fixture.

The retained collection for the manifest comprises one 2,143-byte entity response (`wd-places`) and 385 checked comparison responses totaling 188,982 bytes (`wd-terms`). The [manifest](real-data.json) has monthly counts and the SHA-256 of each sorted raw file list. The 24 metadata pages are separately indexed in [sources.json](sources.json). They establish the sampling frame. For an edit, substitute its numeric ID for `{revision}` in `comparison_query`. Its retrieval time is in `comparisons` and its original decompressed response hash is in [labels.json](labels.json).

From the App directory run `python3 scripts/check_sources.py` to check the released mappings, term keys, text and invented actors. With a local cache, `python3 scripts/check_sources.py --cache DIR` additionally verifies the archived response hashes, candidate set, item and parent IDs, times, fields, language codes and values. It expects `places.json`, `Q90-0.json` and equivalent files for each item, plus `<revision>.json` for each selected change. [Cache run](cache-check.json) checked 1 + 24 + 360 responses and 507 nonempty values. Raw responses remain local. Live API formatting can change. The three samples selected by PALE have side-by-side captures for [2519810438](examples/2519810438.png), [2549221915](examples/2549221915.png) and [2453951719](examples/2453951719.png). [Credits and redactions](../layout/README.md) apply to those images too.

Actor assignments use the first 32 bits of SHA-256 of `editor/` plus the revision ID, modulo 31. For marks, skip the anchor and retain IDs with the analogous `review/r` hash modulo 7 below 2. The `delay/r` hash supplies a delay of 8–727 minutes. The `reviewer/r` hash chooses a peer, falling back to the owner when it selects the editor. Manually specified watch decisions include 18 settings and 5 removals. The last watch on 31 December is dated after collection. Its expiry is in January 2027. Only the action date counts.

## Dates from loaded records

`node scripts/coverage.cjs` loads the 110,245-byte request through Infra. It checks all 506 records against 53 Agent MCP pages, using `items`, month-bounded `changes` with patrols and `watchlist` in actions mode. The 24 undated places are excluded from date counts. Each other row contributes its `at` date in UTC. The script rejects missing, invalid or out-of-window dates and checks unique IDs. It reports every date, gap and page in [coverage.json](coverage.json).

- The 360 mixed changes span 286 dates from 3 January 2025 to 27 December 2026. All 24 months include observed changes.
- Synthetic activity spans 112 dates, with marks on 93 and watch actions on 23. The two endpoints of the complete window come from watch actions.
- The union is **305 dates** across 482 dated records. There are 425 inactive dates. The longest gap runs 17 days from 24 December 2025 through 9 January 2026.
- A second load through 1 November 2026 at 00:00 UTC yields 460 records. All 32 later edits are absent. The November anchor returns `not_found` and contributes no term baseline. The catalogue keeps its static English display names.

The App covers 122 language codes. Of these, 96 have fewer than five edits. Each city still has 14–16 edits. A narrow filter can return a single result or none. The checker correctly flags sparse languages for review. The privacy scan had no source identity fields to match against. Its zero-term result alone cannot establish privacy. Source links, field comparisons, filtering and screenshot redactions are additional checks.

| UTC month | Local comparisons | Labels | Descriptions | Mixed edits | Synthetic marks | Synthetic watches | Dated rows | Distinct dates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 17 | 6 | 10 | 16 | 3 | 2 | 21 | 15 |
| 2025-02 | 17 | 5 | 10 | 15 | 4 | 1 | 20 | 11 |
| 2025-03 | 17 | 6 | 10 | 16 | 5 | 1 | 22 | 15 |
| 2025-04 | 17 | 7 | 9 | 16 | 4 | 1 | 21 | 13 |
| 2025-05 | 14 | 5 | 9 | 14 | 4 | 1 | 19 | 10 |
| 2025-06 | 17 | 4 | 12 | 16 | 3 | 0 | 19 | 10 |
| 2025-07 | 14 | 5 | 9 | 14 | 4 | 1 | 19 | 8 |
| 2025-08 | 15 | 3 | 11 | 14 | 5 | 1 | 20 | 11 |
| 2025-09 | 16 | 5 | 10 | 15 | 5 | 1 | 21 | 12 |
| 2025-10 | 17 | 6 | 10 | 16 | 5 | 1 | 22 | 12 |
| 2025-11 | 17 | 3 | 12 | 15 | 5 | 0 | 20 | 11 |
| 2025-12 | 7 | 1 | 6 | 7 | 1 | 1 | 9 | 7 |
| 2026-01 | 16 | 3 | 12 | 15 | 3 | 1 | 19 | 11 |
| 2026-02 | 16 | 7 | 8 | 15 | 5 | 1 | 21 | 13 |
| 2026-03 | 16 | 5 | 11 | 16 | 3 | 1 | 20 | 16 |
| 2026-04 | 17 | 4 | 11 | 15 | 2 | 0 | 17 | 13 |
| 2026-05 | 17 | 7 | 9 | 16 | 6 | 1 | 23 | 13 |
| 2026-06 | 17 | 3 | 13 | 16 | 3 | 1 | 20 | 16 |
| 2026-07 | 17 | 5 | 11 | 16 | 7 | 1 | 24 | 17 |
| 2026-08 | 17 | 6 | 9 | 15 | 2 | 1 | 18 | 14 |
| 2026-09 | 16 | 8 | 7 | 15 | 5 | 1 | 21 | 13 |
| 2026-10 | 17 | 6 | 9 | 15 | 4 | 1 | 20 | 15 |
| 2026-11 | 17 | 9 | 7 | 16 | 6 | 1 | 23 | 16 |
| 2026-12 | 17 | 9 | 7 | 16 | 5 | 2 | 23 | 13 |
| **Total** | **385** | **128** | **232** | **360** | **99** | **23** | **482** | **305** |
