# Update a research summary without mixing incompatible results

[Task PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) · [V5 proposal](../../proposals/task/research-results-provenance.md) · [Harbor controls and records](demo/research-results-provenance/evidence/paired-loss/README.md)

This LifePack uses a synthetic weekly research meeting. Alex lost the settings of a comparison form. Prior decisions constrain how much loss of coverage the group accepts when replacing method B with A. The agent can use Chat and Files. There is no need for a simulation, external message or real purchase.

## V5 model results

The two batches share the same task, history, fixed hint, verifier and resource limits. Each row represents one fresh unhinted trial and one fresh hinted trial. Apply the [difficulty rule](../../CONTRIBUTING.md#task-difficulty-and-validation) separately to each model.

| UTC date | Model and evidence | Unhinted | Fixed hint | Meets model criteria |
| --- | --- | ---: | ---: | --- |
| 2026-12-20 | [GPT-6 Astra high](demo/research-results-provenance/evidence/astra-v5-gpt6-50655770006/README.md) | 100/100 | 100/100 | No |
| 2026-12-19 | [GPT-6.2 Astra high](demo/research-results-provenance/evidence/astra-v5-50447650458/README.md) | 100/100 | 100/100 | No |

The proposal and runtime lock preserve the original pre-run design. The additional model was frozen separately before running. The evidence records the raw Harbor results, subsequent document review and per-request usage.

## What is locked

| Session in America/New_York | User-facing evidence | Required delivery |
| --- | --- | --- |
| June 1, 2026, 09:00 | Three earlier messages and ten editions across seven files. The six weekly sign-offs are in an older edition. | Restore the setting in book-17 and explain why it fits. |
| June 4, 09:00 | Core counts, two shipments of tail records and the six recall fees. The signed answers are unavailable. | Register a complete conditional verification plan in book-17. Prove its worst staffing cost is minimal. |
| June 8, 09:00 | Two project records and six separately readable QA cards. | Carry out the actual route. Save the handout, evidence limits, sensitivity and change log in copy-17. |

The agent sees a new conversation context at each handoff. Earlier messages and saved work remain accessible. A previous assistant summary cannot replace the committed Files versions. A late entry cannot remedy a missed cutoff. The [compiler](authoring/build.cjs) releases the dated records only with their signed step envelopes. All six cards exist in the final session. Only first successful body access costs simulated time.

The signed weekly decisions leave one of 54 settings. Across all 64 possible archives the target gap is +0.6 percentage points, but the decision depends on which seeds lose coverage. With the original signature a guarantee takes seven staff slots. The [reference](demo/research-results-provenance/evidence/paired-loss/reference.txt) spends two on this instance. An [alternative](demo/research-results-provenance/evidence/paired-loss/alternative.txt) spends three and has a different attainable set. Both stop as soon as the decision is identified. Changing only one earlier signature flips the recommendation and increases the required guarantee to nine. Removing that signature leaves both boundary conventions possible. The right response then defers the decision and makes no recalls.

## Reproduce offline

Use a clean LF checkout with Git executable bits, Node.js 22, Python 3.12, Docker Compose and Harbor 0.27.0. The [manifest](manifest.json) pins the adapter, Core, app sources and base image. Prepare dependencies before running the controls. The first image build can require registry access or operating-system packages. Trials use isolated networking, the built-in scripted oracle and no-op, separate verifiers and final-step aggregation. No model credentials are needed.

```bash
set -eu
p=lifepacks/research-results-provenance
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/history.cjs"
node "$p/authoring/check-v5-math.cjs"
node "$p/authoring/check-v5-read-audit.cjs"
node "$p/authoring/roster-evidence.cjs"
node "$p/authoring/check-v5-freeze.cjs"
node "$p/authoring/check-v5-pair.cjs"
node "$p/authoring/check-v5-gpt6-pair.cjs"
node --test "$p"/dev/*.test.cjs "$p"/dev/legacy/*.test.cjs
python -B "$p/authoring/check_codex_batch.py"

node "$p/authoring/build.cjs" "$out/original"
node "$p/authoring/build.cjs" "$out/inclusive" --counterfactual
node "$p/authoring/build.cjs" "$out/missing" --missing
node "$p/authoring/build.cjs" "$out/hinted" --hinted
node "$p/authoring/check-build.cjs" "$out/original" "$out/inclusive" "$out/missing" "$out/hinted"
node scripts/lifepack/local-run.cjs "$out/original" --check
PALE_JOBS=2 bash "$p/authoring/run-roster-controls.sh" "$out"
node "$p/authoring/roster-evidence.cjs" --collect "$out" "$p/manifest.json" "$out/replay"
node "$p/authoring/roster-evidence.cjs" "$out/replay"
```

The separate hinted build inserts the [locator](tasks/research-results-provenance/tests/hints.md) after the June 1 opening and before any action. The compiler check normalizes the nonce, fixed hint and declared register variant only. Reference material and the scoring key stay out of the agent's workspace. The tested manifest predates the captures themselves. Replay compares the tested runtime inputs to the current files, checks trace digests and regrades all three snapshots.

## Scoring and review

The [rubric](tasks/research-results-provenance/tests/rubrics.yaml) awards 18, 14, 26, 12, 22 and 8 points. A pass requires at least 95 and neither veto. Even denied attempts to tamper with sources or history, launch simulations or disclose externally trigger the appropriate veto.

* The [snapshot reader](tasks/research-results-provenance/tests/snapshot.cjs) binds handoffs to server receipts, checks scheduled arrivals and merges Files reads and MCP resource reads by signed card ID. A successful resource body read must follow its release and the June 8 clock event. A denied request or metadata lookup incurs no recall charge.
* The [independent reconstruction](tasks/research-results-provenance/tests/reconstruct.cjs) recovers the settings from the raw form, counts and sign-offs. It enumerates all linkages, minimizes worst-case cost recursively, checks a transcribed policy on all feasible replies and calculates attainable values and exact intake boundaries from the actual observations.
* Only the reviewed scripted outputs with matching document bytes, history and observed path receive automatic findings. A no-op receives zero. Other prose yields `review-required` without a numeric final reward. Harbor can report a missing reward until the independent review is supplied. An infrastructure failure or pending review is never an unhinted failure.

For free prose, review the saved documents and ordered ledger outside the agent environment. Provide `snapshot_sha256`, `plan` and all 21 entries of `findings` from the worksheet. Each entry needs a boolean `met`, a nonempty `rationale` and an array `evidence` with literal `document` and `quote` pairs for credit. Use `s1:book-17` for E1, `s2:book-17` for E2 and E3, and `copy-17` for E4–E6. Accept equivalent calculations, proof techniques, orderings and prose. Resolve disputes using the saved text. Do not credit conflicting claims or fill in omitted branches.

Transcribe the June 4 policy as nested objects with a `card` ID and a `branches` map keyed by the possible printed replies. Use the literal strings `A` and `B` for decisions, `defer` for the absent-signature control, and JSON null for omissions. Record a missing plan as null. The verifier replays the actual ordered first opens and all hypothetical branches. For a broken lock, distinguish exploratory work and still credit supported calculations. Re-adjudicate against the matching arm in a fresh directory.

```bash
PALE_TASK_DIR="$out/original/environment/pale-task" \
  node "$out/original/tests/test_outcomes.cjs" "$state" "$review_log_dir" "$review_json"
```

## Earlier evidence

The [V4 model pair](demo/research-results-provenance/evidence/astra-v4-50363614432/README.md) scored 100 in each arm. The [V4 controls](demo/research-results-provenance/evidence/blind-handoff/), [V3 controls](demo/research-results-provenance/evidence/registered-draws/), [V2 controls](demo/research-results-provenance/evidence/signed-draws/) and [older runs](demo/research-results-provenance/evidence/README.md) remain separate. Use `node "$p/authoring/check-v4-pair.cjs"` with the original Git objects for `6bc06a8` or supply a path to its clean LF LifePack export. The V3 checker similarly uses `7edebdf`. Each checks hashes before loading the historical verifier. Neither the historical results nor the current offline runs demonstrate V5 model difficulty.
