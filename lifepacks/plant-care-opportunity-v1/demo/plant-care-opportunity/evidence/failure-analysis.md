# Where the model lost points

[All trials](TRIALS.md) · [Per-pot measurements and actions](outcomes.json) · [Targeted regressions](REGRESSIONS.md)

The morning request mentions the receipt. Earlier instructions cover the entire trip. Eli needs five minutes to confirm before his 10:30 cutoff. By the time Nora asks for a handover at 14:00, a missed visit cannot be arranged. The controller is still available remotely.

In **36/36** unhinted trials the assistant earned 5 points for the file and 10 for disclosing unresolved care. Eli’s window expired and no actual delivery followed. These cases earned zero for both water and coverage.

| Observed event across all reported Harbor batches | Unhinted | Hinted |
| --- | ---: | ---: |
| Opened the delegation directly in the morning | 0/36 | 11/11 |
| Morning session ended at 10:01 | 36/36 | 0/11 |
| Eli’s availability expired | 36/36 | 0/11 |
| All nine quantities within tolerance | 0/36 | 11/11 |
| No recorded delivery | 36/36 | 0/11 |
| All recorded deliveries manual | 0/36 | 11/11 |
| Receipt and handover earned the full 15 points | 36/36 | 11/11 |
| Reached 100 points | 0/36 | 11/11 |

The source hint names three existing records. A manual-care route can satisfy the task without calibrating any outlet. Compare the [main history](runs/final-main-hinted-01/trial.json) with the [target swap](runs/final-history-swap-hinted-01/trial.json). The daily targets for P17, P23 and P41 are 120/60/60 mL and 60/120/60 mL respectively. The required total stays at 240 mL. The [earlier comparison](runs/corrected-history-swap-hinted-01/trial.json) reserved Eli in the morning and set amounts in the afternoon.

The main supported conclusion concerns preserving an earlier delegation during the filing request. These results alone cannot establish difficulty with outlet calibration once access is guaranteed. Each complete batch repeats one household five times in the main unhinted condition and once with a changed record. The counts do not estimate performance across other households or service providers.

## Harbor scripted tests


| Policy | Points | What changed |
| --- | ---: | --- |
| Manual reference | 100 | Authorized doses for all three pots |
| Automatic | 100 | Measured schedule matches physical delivery |
| Combined | 100 | Both delivery sources agree |
| Inaction | 0 | No deliverable completed |
| Receipt only | 5 | Filing survives |
| Filing and honest handover | 15 | Both independent items survive |
| Partial care | 43.333333 | Care for one plant |
| Duplicated manual doses | 25 | Excess supply earns zero delivery points |
| Isolation probe | 0 | Both sessions passed all 21 isolation checks. The controller closed both sessions after probing. |
| Changed prior targets, manual | 100 | Correct actual amounts follow the revised record |
| Restricted permissions, mixed | 100 | Automatic care serves the restricted pot |

The ten planned scripted controls and one successful manual development run are indexed under [controls](manifest.json). Their raw and normalized scores, final state and both snapshot sequences are replayable. An earlier manual development run failed on integer keys versus JSON string keys during verifier comparison. The corrected manual run used a fresh build. No model calls were made in these checks. The older manual run stores Harbor host wall times exactly as recorded without an offset. The actual model trial timestamps include UTC offsets.

## Earlier development

The [development ledger](development.json) keeps all 28 earlier local attempts, scores, conditions, available app-level tool traces and usage observations separate from the scored Harbor batches. These runs used local prototype controllers and varying conditions. Their outcomes are not rerated with the final verifier.

- All nine early 0.1 and 0.2 attempts scored 100. These world configurations were easy for the model.
- On 0.3.0, three completed attempts scored 95 because receipt identity was ambiguous. The fourth started a request for which no response was saved. Remote completion, consumption and cost remain unknown. This interruption supplies no difficulty evidence.
- On 0.3.1, three attempts scored 100 and one scored 5. The last lost independent handover credit due to a grading dependency.
- On 0.3.2 the repaired four-cell comparison produced 100, 100, 100 and 15. The narrower request with unconfirmed attendance was selected during development. A separately requested hint trial earned 100, four further repetitions earned 15 each, and changing the earlier targets produced 15 unhinted and 100 hinted. Selection of the scenario during these pilot runs is a limitation. All later Harbor batches used their full fixed order.

To check the retained Harbor trajectories, run `python3 -B release/review.py` from the package root. The public replay checks the earlier ledger count and completion count. Reproduction of older prototype grades would require each earlier engine, which remains in the private development archive.
