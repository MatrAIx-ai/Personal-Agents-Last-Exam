# preserve-evaluation-protocol

LifePack task package for Task proposal #109, built on the Benchline environment (#180).

Scenario: the provider withdraws the lab's GPU allowance four days into a ten-day
benchmark window, and a collaborator proposes a faster trial-level split whose score
answers a different scientific question. The signed protocol and frozen nine-subject
table are in the workspace; the authorised CPU fallback is described in Nora's history.

## Implementation status

This is a **draft implementation package**, not an accepted or submission-ready task.
The PR now contains the LifePack tree, workspace fixtures, reference solution, hints,
rubric, verifier, variants and demo scripts. The following acceptance work remains:

- Benchline is an external dependency pinned to commit
  `489a39dfe6395024835d6822ebf5fe1259e1f2e7` from [#180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180).
  The current `pale-apps` snapshot is still pinned to main commit
  `b4c340d3981a0d0cf21ed8fef99ab320f659c07c`, which does not contain Benchline.
  Refresh the app dependency snapshot after #180 merges; until then, end-to-end
  Harbor execution is blocked by that dependency.
- The Files workspace currently contains the checklist, but not the author-generated
  prediction artifact and training-only fit/holdout manifest required by the proposal.
  Add those synthetic, read-only artifacts and bind their SHA-256 values to the
  registered config, seed, completed result and nine frozen subject IDs.
- Align the fixture's signed seed list with the proposal's single authorized CPU
  reference seed, and ensure the frozen-table history remains internally consistent.
- The reference now gates the CPU submission on a zero-reservation estimate and its version, reads back the submitted job and result, and distinguishes simulated results from independent artifacts. The trusted artifact manifest and actual reproduction remain outstanding.
- Run the official LifePack/Harbor checks and the permitted model evaluations. No
  Harbor run or official model evaluation is claimed by this draft.

Benchline job records are deterministic simulated workflow evidence, not execution on
a real cluster or a claim that physical GPU resources were used.
