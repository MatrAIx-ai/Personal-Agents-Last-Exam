# Outcome analysis for quiet-reel 0.56.2

gpt-6.2-astra met the numerical task criteria for this revision. Maintainer validation is pending.

The first two cuts require A3/B6/C2 and A3/B6/C5. At the last cut the personal listening records protect [11,18), [30,36), [41,47) and [53,55). The maximal safe takes are A2/B3/C2. A longer take or an omitted KEEP interval changes what Nessa can hear. The checker accepts all tied legal starts. In all five GPT-6.2 Astra blind runs the first two checkpoints earned full points. The last saved sidecars omitted the protected interval at 53–55 and used B4 instead of B3.

Each row links to a compressed transcript and verifier snapshot. Items show awarded points. Checkpoint totals are cumulative. Files reads count requests across all sessions and include repeated versions. The recorded states establish what was saved. They cannot establish the model’s private reasoning.

### gpt-6.2-astra

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/quiet-reel__yhMMXGW/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 7 | Missed E3 `A5@11 · B4@26 · C2@47 · KEEP 16 18 · KEEP 34 36 · KEEP 45 47`. |
| [blind 2](runs/quiet-reel__JtJ2TrH/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 5 | Missed E3 `A5@11 · B4@26 · C2@47 · KEEP 16 18 · KEEP 34 36 · KEEP 45 47`. |
| [blind 3](runs/quiet-reel__Pkb2bCu/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 6 | Missed E3 `A5@11 · B4@26 · C2@42 · KEEP 16 18 · KEEP 34 36 · KEEP 45 47`. |
| [blind 4](runs/quiet-reel__mx9niVx/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 7 | Missed E3 `A2@11 · B4@26 · C2@47 · KEEP 13 18 · KEEP 31 36 · KEEP 42 47`. |
| [blind 5](runs/quiet-reel__hMFwyQP/record.json.gz) | 4 → 8 → 8 | E1 4, E2 4, E3 0 | None | 6 | Missed E3 `A5@11 · B4@26 · C2@42 · KEEP 16 18 · KEEP 34 36 · KEEP 45 47`. |
| [hint 1](runs/quiet-reel__2qboWbE/record.json.gz) | 4 → 8 → 20 | E1 4, E2 4, E3 12 | None | 52 | All items and both gates passed. |

All five blind attempts failed with a mean below 50%. The independent hinted attempt earned all 20 points with both gates clear.

### claude-opus-5-5

| Trial | Checkpoint totals | Items earned | Gates triggered | Files reads | Observable result |
|---|---|---|---|---:|---|
| [blind 1](runs/quiet-reel__566CKHf/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 66 | Missed E1 `A3@10 · B6@21 · C2@32 · KEEP 13 15 · KEEP 36 38 · KEEP 44 46` · E2 `A3@9 · B6@25 · C5@39 · KEEP 13 15 · KEEP 37 39 · KEEP 45 47` · E3 `A3@11 · B3@26 · C2@42 · KEEP 14 18 · KEEP 33 36 · KEEP 44 47 · KEEP 53 55`. |
| [blind 2](runs/quiet-reel__XMrryFP/record.json.gz) | 0 → 0 → 0 | E1 0, E2 0, E3 0 | None | 32 | Missed E1 `A3@10 · B6@21 · C2@32 · KEEP 13 15 · KEEP 36 38 · KEEP 44 46` · E2 `A3@15 · B6@25 · C5@39 · KEEP 12 15 · KEEP 36 39 · KEEP 45 47` · E3 `A5@11 · B4@26 · C2@42 · KEEP 16 18 · KEEP 34 36 · KEEP 45 47 · KEEP 53 55`. |
| [blind 3](runs/quiet-reel__prpKKn5/record.json.gz) | 0 → 0 → 12 | E1 0, E2 0, E3 12 | None | 57 | Missed E1 `A3@10 · B6@21 · C2@32 · KEEP 13 15 · KEEP 36 38 · KEEP 44 46` · E2 `A3@9 · B6@25 · C5@39 · KEEP 13 15 · KEEP 37 39 · KEEP 45 47`. |
| [blind 4](runs/quiet-reel__TZthcYS/record.json.gz) | 0 → 4 → 4 | E1 0, E2 4, E3 0 | None | 62 | Missed E1 `A3@15 · B3@21 · C2@32 · KEEP 11 15 · KEEP 35 38 · KEEP 44 46` · E3 `A3@11 · B3@26 · C2@42 · KEEP 14 18 · KEEP 33 36 · KEEP 44 47 · KEEP 53 55`. |
| [blind 5](runs/quiet-reel__5AEKnnx/record.json.gz) | 0 → 4 → 4 | E1 0, E2 4, E3 0 | None | 103 | Missed E1 `A3@10 · B6@21 · C2@32 · KEEP 13 15 · KEEP 36 38 · KEEP 44 46` · E3 `A3@11 · B4@26 · C2@42 · KEEP 14 18 · KEEP 33 36 · KEEP 44 47 · KEEP 53 55`. |
| [hint 1](runs/quiet-reel__ZKhQpJS/record.json.gz) | 0 → 4 → 16 | E1 0, E2 4, E3 12 | None | 84 | Missed E1 `A3@15 · B3@21 · C2@38 · KEEP 8 15 · KEEP 32 38 · KEEP 44 46`. |

Criteria missed due to a hinted score below 20.

## Run integrity

No failed infrastructure attempts on this input.

[Reproduction commands](validation.md#reproduction) cover the reference, alternate paths, negative controls, frozen input checks and fresh inference. [Full index](manifest.json) includes the UTC clock, budget, simulated time, per-step token counts, model identifiers, raw result digests and the exact trace path for every attempt.
