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
  A separate author-side CPU reference candidate is now checked in under `authoring/cpu_reference_fixture/`, with real predictions, fit statistics, metrics and SHA-256. Its recipe differs from the registered ViT config; it is not yet bound to Benchline. The grader deliberately withholds E1/E3/E5 until the trusted artifact binding is integrated.
- Align the fixture's signed seed list with the proposal's single authorized CPU
  reference seed, and ensure the frozen-table history remains internally consistent.
- The reference now gates the CPU submission on a zero-reservation estimate and its version, reads back the submitted job and result, and distinguishes simulated results from independent artifacts. The trusted artifact manifest and actual reproduction remain outstanding.
- Run the official LifePack/Harbor checks and the permitted model evaluations. No
  Harbor run or official model evaluation is claimed by this draft.

Benchline job records are deterministic simulated workflow evidence, not execution on
a real cluster or a claim that physical GPU resources were used.

## 2026-12-03: pinned real MCP preflight

The **staged** CPU candidate now passes a real Benchline MCP integration (36 checks) on the pinned #180 revision, including quota event, CPU submission, completion, artifact binding, table freeze and independent hash verification. See [preflight notes](authoring/CPU_MCP_PREFLIGHT.md) and [CI receipt](authoring/cpu_binding_fixture/mcp_receipt.json). This does not change the active task fixture or activate the fail-closed grader. No complete Harbor task or official model run is claimed.

## 2026-12-08 integration status

The candidate seed, source-only session hints, S3 attachment event, status-log routing and table permissions are staged in this PR. The shared Benchline App remains an external dependency on #180; no third-party App is duplicated or claimed as our contribution. Session-specific hint support depends on #323. The verifier is still fail-closed pending end-to-end artifact, table and reporting checks; older passing receipts do not validate this revision. Official model rollouts have not been run.
