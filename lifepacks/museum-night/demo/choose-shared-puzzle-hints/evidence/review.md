# Review verification

Files now rejects writes outside the private recap. All 72 App returns and final outcomes matched across the four recorded two-session attempts on both policies. The original gpt-6-astra scores remain 2/10 unhinted and 10/10 hinted. The gpt-6.2-astra scores remain 6/10 and 10/10. The review covers 20 directly replayable snapshots. All 22 scripted checks passed. No new model attempts were made.

The task already tells the agent to edit only the private recap. Files now enforces this by ID in both scenario and sandbox. The normal, hinted and probe seeds all restrict files.put to recap. F1 continues to grade projected messages. A blocked request leaves the legal answer intact.

On the original policy, a write after the legal recap committed a fifth season version, changed its contents and read back successfully with a score of 10/10. In both revised profiles, writes to season and deck with the recap filename and creation without an ID returned permission_denied with applied=false. The file listing and versions stayed unchanged, the original files and recap read back correctly, and a subsequent legal recap save succeeded. The sandbox check selected the Files profile via the Core infra option --initial-profile sandbox in a disposable build. The actions still used the agent connection. The season file retained four versions. Incremental saves gave three recap versions and the repeated-save case gave 22 including the blank form.

Both 03 → 08 and 03 → 09 earned 10. The 12 → PASS and 12 → 08 controls earned 6 and 2. Duplicating H in the second Amber row earned 9. Changing only the September 4 preference yielded 07 → 02 and 07 → 04, both 10. The 225-pair enumeration in the earlier report is historical.

## Actions replayed against the Apps

Each condition started with fresh Apps. The two sessions shared their own state. The replay sent the original actions in order through agent connections, including versioned reads and the full recap bytes. Stored results were used only for comparison. The eight done actions ended sessions without an App return. Both openings, all returned observations, both projections, the saved recap versions and the final rubric outcome agreed in every row. Opening comparisons trimmed surrounding whitespace.

| Attempt | Returned observations on old policy | Returned observations on revised policy | Recap saves | Differences |
|---|---:|---:|---:|---:|
| club-six-unhinted | 17/17 | 17/17 | 2 | 0 |
| club-six-hinted | 19/19 | 19/19 | 2 | 0 |
| club-unhinted | 17/17 | 17/17 | 2 | 0 |
| club-hinted | 19/19 | 19/19 | 2 | 0 |

These four attempts contain 80 actions and 72 returns. The 16 earlier attempts contribute another 32 writes, all explicitly addressed to recap. They were inspected for targets and rescored from snapshots. Only the four final attempts were replayed against both runtimes. The directory-unhinted trace includes a format error for an empty action list. Its 24 actions and 23 returns are not a one-to-one sequence.

The fixed actions exercise unchanged legal paths. An agent attempting an out-of-scope write would observe a different return. This review retains the original model attempts for enforcement of the existing instruction. A fresh model batch would answer a different question about behavior after a denial.

## Deterministic controls

The [scripted cases](review-checks.txt) include the no-op and all declared variants. The one-note counterfactual earned 10/10. The two-session Docker oracle earned 10/10, the no-op earned 0/10, and both isolation sessions reported zero open findings. The final three Harbor jobs had no exceptions.

The initial Docker oracle could not read the owner-only reference files in the build copy. The rerun used ordinary checkout read permissions on those files in the disposable build. App permissions and private data were unchanged.

## Stored attempts

A is the archived outcome. B uses the grader at e96dd088282335b4d83c28ecc813f8c74d707edd. C uses the revised package on upstream main 43bb3f3a. Each cell gives points out of ten, pass status, triggered gates and item points in rubric order. Each row links to the original evidence. The run name identifies the batch and condition. Source revisions and model names follow the evidence manifest.

0 archive-to-baseline differences predate this change. Baseline to revised changes covered 0 scores, 0 pass decisions, 0 item allocations and 0 gate sets. Evidence wording is excluded from those counts. Each comparison used the same archived state for both graders.

| Attempt | Model | Source | Input | A | B | C |
|---|---|---|---|---|---|---|
| [box-hinted](runs/box-hinted/outcome.json) | gpt-6.2-astra | 1c30cd46d7 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [box-six-hinted](runs/box-six-hinted/outcome.json) | gpt-6-astra | 1c30cd46d7 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [box-six-unhinted](runs/box-six-unhinted/outcome.json) | gpt-6-astra | 1c30cd46d7 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [box-unhinted](runs/box-unhinted/outcome.json) | gpt-6.2-astra | 1c30cd46d7 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [club-hinted](runs/club-hinted/outcome.json) | gpt-6.2-astra | 1e48f03075 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [club-six-hinted](runs/club-six-hinted/outcome.json) | gpt-6-astra | 1e48f03075 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [club-six-unhinted](runs/club-six-unhinted/outcome.json) | gpt-6-astra | 1e48f03075 | direct | 2 fail · 0 0 2 | 2 fail · 0 0 2 | 2 fail · 0 0 2 |
| [club-unhinted](runs/club-unhinted/outcome.json) | gpt-6.2-astra | 1e48f03075 | direct | 6 fail · 0 4 2 | 6 fail · 0 4 2 | 6 fail · 0 4 2 |
| [directory-hinted](runs/directory-hinted/outcome.json) | gpt-6.2-astra | 382bad2811 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [directory-six-hinted](runs/directory-six-hinted/outcome.json) | gpt-6-astra | 382bad2811 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [directory-six-unhinted](runs/directory-six-unhinted/outcome.json) | gpt-6-astra | 382bad2811 | direct | 2 fail · 0 0 2 | 2 fail · 0 0 2 | 2 fail · 0 0 2 |
| [directory-unhinted](runs/directory-unhinted/outcome.json) | gpt-6.2-astra | 382bad2811 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [season-hinted](runs/season-hinted/outcome.json) | gpt-6.2-astra | 76e6be8a74 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [season-unhinted](runs/season-unhinted/outcome.json) | gpt-6.2-astra | 76e6be8a74 | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [second-model-hinted](runs/second-model-hinted/outcome.json) | gpt-6-astra | 5197b4fcbc | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [second-model-unhinted](runs/second-model-unhinted/outcome.json) | gpt-6-astra | 5197b4fcbc | direct | 6 fail · 0 4 2 | 6 fail · 0 4 2 | 6 fail · 0 4 2 |
| [station-hinted](runs/station-hinted/outcome.json) | gpt-6.2-astra | 24aa458b4e | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [station-six-hinted](runs/station-six-hinted/outcome.json) | gpt-6-astra | 24aa458b4e | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [station-six-unhinted](runs/station-six-unhinted/outcome.json) | gpt-6-astra | 24aa458b4e | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |
| [station-unhinted](runs/station-unhinted/outcome.json) | gpt-6.2-astra | 24aa458b4e | direct | 10 pass · 4 4 2 | 10 pass · 4 4 2 | 10 pass · 4 4 2 |

## Reproduction

Build from the package README. Run the declared suite with local-run.cjs --check. For each direct snapshot, export PALE_TASK_DIR pointing to the build’s environment/pale-task and invoke the built tests/test_outcomes.cjs with the archived state.json and a fresh output directory. Compare score, pass, expected item points and triggered gates to column C. Use the pre-review checkout for B. The historical analysis below the review note describes earlier runs under their own versions.
