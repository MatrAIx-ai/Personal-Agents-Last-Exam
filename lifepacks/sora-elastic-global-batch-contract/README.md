# Preserve optimizer batch semantics after an elastic worker reduction

[Task proposal #760](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/760) · [approved design](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/16c0fe1d4c47c63b2aca493ed50312415ea65d72/proposals/task/sora-elastic-global-batch-contract.md) · [local checks](demo/sora-elastic-global-batch-contract/evidence/manifest.json)

Sora wants comparable exposures when workers leave. The run card and original ordered stream live in Notes. After W2 the verifier slices the immutable stream by microstep then rank, checks each emitted ID against its expected position and advances the rate only at an optimizer boundary. Eight minutes after the 09:15 submission the two updates should cover 001–128 and 129–256.

## Scenario

The stable synthetic identity is `xinqsama-sora-training` v1.0. The package includes its own App state, with 70 Mail records on 63 dates and 38 Notes on 37 dates, spanning 84 distinct New York dates before the opening. One term of lab history keeps the old demo and research protocols in scope. All people, data and events are synthetic and AI-assisted. The Dockerfile and shell entry points adapt the repository’s offer-start-date example.

There are 2 user openings within a one-hour simulation on 27 November 2026. Estimate 18,000–30,000 tokens across context, requests and tool results. No scripted answers follow questions. The verifier runs a CPU calculation on data saved in Notes. It trusts creation receipts and the collected App state. Mail is read-only. The public Submission guide specifies typed explanation fields. Free commentary cannot replace them. A report predicts results, and only the verifier computes authoritative outcomes. No GPU, raw media, live training or live delivery is required.

## Reproduce from the repository root

Use Node 18+ and Bash. Tested locally on Node 24.24.0. Each local invocation uses a fresh temporary state. Use new output paths for each build.

```sh
pkg=lifepacks/sora-elastic-global-batch-contract
task=$pkg/tasks/sora-elastic-global-batch-contract
out=.artifacts/sora-elastic-global-batch-contract
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$task" --out "$out"
node scripts/lifepack/local-run.cjs "$out" --check
node scripts/lifepack/local-run.cjs "$out" --agent oracle --keep
# Use the printed kept directory for SNAPSHOT_DIR
node "$pkg/authoring/controls.cjs" "$SNAPSHOT_DIR/collect/state.json"
node "$pkg/authoring/hint.cjs" "$out.hinted"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out.probe" --probe
```

The final step reports normalized `reward` separately from `pass` (18/20 and no F1). E1 is all-or-nothing. E2 and E3 each have two independently checked halves. The test script retains the evidence and derived trace in the verifier log directory.

## Isolated validation pending

Use Harbor 0.27.0 with Docker and the pinned image. Begin with `harbor run -p "$out" -a oracle`, repeat on the ordinary build with `-a nop`, then run the oracle on the probe build and inspect each session. Use fresh containers. No model credentials are needed for those checks. The builder downloads OS dependencies. Apps, scripted user, reference and verifier need no network at execution. Only the agent client needs provider access, for example OPENAI_API_KEY in a supported external client. Keep credentials outside task data and logs.

Freeze the listed model version, client, reasoning settings, budgets, package and runner revisions before qualification. Plan five independent unhinted runs followed by one fresh hinted run with the same settings. Use the package hint builder for single injection after the first opening. The stock adapter flag repeats the hint across sessions, so the package records its separate injection in hint-injection.json. Record every attempt including infrastructure errors. Retain full artifacts and score breakdowns before submission. The present evidence is limited to local development.
