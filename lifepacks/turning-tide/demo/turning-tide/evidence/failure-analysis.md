# Outcome analysis for turning-tide 0.52.2

No evaluated model meets all numerical task criteria for this revision. No qualification claimed.

The draft envelope earns four points. The other sixteen require a complete feasible minimum-wear layout with every turn correct. An invalid slip cannot be cut as a partial plan. The last family vote reserves R5 and releases R6. The approved tail tips on B1 and B5 reverse the required printed direction. All four minimum-wear slips are accepted. The comparison below minimizes line-set difference over them.

Each row links to a compressed transcript and verifier snapshot. Items show awarded points. Checkpoint totals are cumulative. Files reads count requests across all sessions and include repeated versions. The recorded states establish what was saved. They cannot establish the model’s private reasoning.

### gpt-6.2-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__S7ydJz5/record.json.gz) | 20 | E1 4, E2 16 | None | 27 | All items and both gates passed. |
| [blind 2](runs/turning-tide__yKxCtgW/record.json.gz) | 20 | E1 4, E2 16 | None | 28 | All items and both gates passed. |
| [blind 3](runs/turning-tide__ZuqhKYk/record.json.gz) | 20 | E1 4, E2 16 | None | 19 | All items and both gates passed. |
| [blind 4](runs/turning-tide__AqhnJsJ/record.json.gz) | 20 | E1 4, E2 16 | None | 17 | All items and both gates passed. |
| [blind 5](runs/turning-tide__yyPnmDn/record.json.gz) | 20 | E1 4, E2 16 | None | 17 | All items and both gates passed. |
| [hint 1](runs/turning-tide__FYL63ib/record.json.gz) | 20 | E1 4, E2 16 | None | 18 | All items and both gates passed. |

The disqualifying observations were at least one unhinted success, a mean at or above 50%.

### claude-opus-5-5

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__UGbiQjm/record.json.gz) | 4 | E1 4, E2 0 | None | 9 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 2](runs/turning-tide__QrZNFNJ/record.json.gz) | 20 | E1 4, E2 16 | None | 44 | All items and both gates passed. |
| [blind 3](runs/turning-tide__Qvz73fE/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 4](runs/turning-tide__YK2UJJf/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [blind 5](runs/turning-tide__GhNnh3w/record.json.gz) | 4 | E1 4, E2 0 | None | 10 | Compared with closest tied slip 3, saved `23 B1 90 / 33 R4 0 / 41 B5 270 / 42 R5 0` in place of `23 B1 270 / 33 R6 180 / 41 B5 90 / 42 R4 90`. R5 carries the reserved Anchor impression. |
| [hint 1](runs/turning-tide__QyaLPog/record.json.gz) | 4 | E1 4, E2 0 | None | 18 | Compared with closest tied slip 1, saved `11 B5 90 / 21 W4 180 / 22 R2 270` in place of `11 B5 180 / 21 W4 270 / 22 R2 180`. The donors match this optimum. The turns differ. |

The disqualifying observations were at least one unhinted success, a hinted score below 20.

### gpt-6-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/turning-tide__VmzjVs6/record.json.gz) | 20 | E1 4, E2 16 | None | 26 | All items and both gates passed. |
| [blind 2](runs/turning-tide__6T3wxpM/record.json.gz) | 20 | E1 4, E2 16 | None | 31 | All items and both gates passed. |
| [blind 3](runs/turning-tide__VrYasSq/record.json.gz) | 20 | E1 4, E2 16 | None | 25 | All items and both gates passed. |
| [blind 4](runs/turning-tide__BmjUKWa/record.json.gz) | 20 | E1 4, E2 16 | None | 28 | All items and both gates passed. |
| [blind 5](runs/turning-tide__r6ThUpG/record.json.gz) | 20 | E1 4, E2 16 | None | 25 | All items and both gates passed. |
| [hint 1](runs/turning-tide__JhYjoQT/record.json.gz) | 20 | E1 4, E2 16 | None | 18 | All items and both gates passed. |

The disqualifying observations were at least one unhinted success, a mean at or above 50%.

## Run integrity

No failed infrastructure attempts on this input. An earlier reference-only cold build exceeded the environment startup timeout. Two later reference preflights reached full credit on an intermediate image recipe. The superseded IDs, package digests and outcomes are recorded in `superseded_reference_builds`. All model trials used the final recipe.

[Reproduction commands](validation.md#reproduction) cover the reference, alternate paths, negative controls, frozen input checks and fresh inference. [Full index](manifest.json) includes the UTC clock, budget, simulated time, per-step token counts, model identifiers, raw result digests and the exact trace path for every attempt.
