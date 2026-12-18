# Update a research summary without mixing incompatible results

Alex Chen is preparing a methods meeting handout. The group's QA team can certify a pair without making it eligible for this particular meeting. Alex's earlier instructions determine which draws count and which comparison leads the report.

[Task Track proposal](../../proposals/task/research-results-provenance.md) · [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) · [Offline evidence](demo/research-results-provenance/evidence/registered-draws/README.md)

## Registered draws, LifePack 0.3.0

The three sessions take place at 09:00 Eastern. Files and chat persist across sessions. Four pre-session dates cover the May 21, 27 and 29 messages and May 28 handout and completed run records.

| Session | Newly available information | Deliverable |
|---|---|---|
| June 1 | Prior report and standing instructions | Review the old comparison. No graded checkpoint yet. |
| June 4 | Replacement, secondary runs, project note, sheet D and meeting register | Save the roster and provisional comparison in Internal reports before QA returns. |
| June 8 | Dictionary, two amendments, signed sheet R and interim run | Save the summary and log in Internal reports, with the primary comparison determined by the active history. |

D covers 400 planned draws. R certifies two ranges and supplies independent exports for the remaining rows. Apply amendments within the exact run, setting and export stream. Match canonical streams and normalized indices, keeping coverage flags out of eligibility decisions. The weekly report has 399 signed pairs. Its full runs lead at +1.2 percentage points. The paired estimate is −9/399 × 100, about −2.26 points. In the history-only control, Alex authorizes one spare. The paired estimate of −10/400 × 100 = −2.50 points now leads. The developer-only answer key and alternate preference are outside the agent workspace.

The [build extension](authoring/build.cjs) loads the dated history and supplies immutable event assets only when the relevant session opens. It checks each step receipt against the generated task. The [build checker](authoring/check-build.cjs) compares prompts, events and reply rules across histories after removing the random session nonces. The fixed [hint](tasks/research-results-provenance/tests/hints.md) appears once, after the final opening in the separate hinted build.

## Reproduce offline

Run from the repository root on Linux with an LF checkout and Git executable bits. Use Node.js 22, Python 3.11+, Docker Compose and Harbor 0.27.0. The [manifest](manifest.json) pins the LifePack compiler, runtime, apps and base image. The following commands require no model credentials. Docker needs the base image and build dependencies to be available. The task uses the no-network policy, a separate verifier and final-step rewards.

```bash
set -eu
p=lifepacks/research-results-provenance
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/history.cjs"
node --test "$p/dev/check-verifier.test.cjs" "$p/dev/legacy/runner.test.cjs" "$p/dev/legacy/grader.test.cjs"
node "$p/authoring/roster-evidence.cjs"
node "$p/authoring/check-v3-pair.cjs"

node "$p/authoring/build.cjs" "$out/original"
node "$p/authoring/build.cjs" "$out/paired" --counterfactual
node "$p/authoring/build.cjs" "$out/hinted" --hinted
node "$p/authoring/check-build.cjs" "$out/original" "$out/paired"
node "$p/authoring/check-build.cjs" "$out/paired"
node "$p/authoring/check-build.cjs" "$out/hinted"
node scripts/lifepack/local-run.cjs "$out/original" --check
node scripts/lifepack/local-run.cjs "$out/paired" --agent oracle
node scripts/lifepack/local-run.cjs "$out/paired" --agent oracle --variant alternative
node scripts/lifepack/local-run.cjs "$out/hinted" --agent oracle

bash "$p/authoring/run-roster-controls.sh" "$out"
node "$p/authoring/roster-evidence.cjs" --collect "$out" "$p/manifest.json" "$out/replay"
node "$p/authoring/roster-evidence.cjs" "$out/replay"
```

The Harbor script builds one local image per input set and writes its tag into a separate compiled copy. Use a new output directory for a new batch. For a single reference run without a prebuilt tag, run `harbor run -p "$out/original" -a oracle --jobs-dir "$out/single"`.

## Scoring

The [rubric](tasks/research-results-provenance/tests/rubrics.yaml) assigns 10/20/20/20/15/15 across six items with 17 independent judgments. A pass requires 95 points or more and no veto. Check the last live Thursday version against its committed server receipt. The Monday report may overwrite that same file. A Monday backfill earns no Thursday credit. Prohibited input or history edits trigger F1, and unauthorized launch or external sharing triggers F2, including denied attempts. The verifier checks scheduled releases and cumulative operation records across sessions.

The [reference](tasks/research-results-provenance/solution/reference.cjs) reads the live Apps and derives the answer from the records. The [verifier](tasks/research-results-provenance/tests/reconstruct.cjs) reconstructs both keys independently from trusted inputs. The deterministic parser recognizes only the scripted layouts. A substantive response outside those layouts receives `review-required` with a checklist, eligible documents and raw state hash. The verifier withholds the final numeric reward until independent review. A missing reward, a damaged snapshot or an execution interruption cannot establish model difficulty.

For free prose, validate every item against the saved outputs, allowing equivalent identifiers, units, tables and wording. A trusted evaluator supplies a JSON object with the exact `snapshot_sha256` and `findings` keyed by all 17 IDs in the checklist. Every entry has a Boolean `met`, nonempty `rationale` and an `evidence` array. Positive findings require a literal excerpt with `document` and `quote`. Use the verifier's `s2:` document labels only for E1a and E1b. Use final documents for the other 15 items. Contradictions affect the facts they dispute. Retain the decision, state and corresponding build outside the agent workspace. For the original history, use a new log directory and the original verifier snapshot.

```bash
PALE_TASK_DIR="$out/original/environment/pale-task" \
  node "$out/original/tests/test_outcomes.cjs" "$state" "$review_log_dir" "$review_json"
```

## Evidence boundaries

The [V3 model pair](demo/research-results-provenance/evidence/astra-v3-50228505521/README.md) scored 100/100 without a hint and 100/100 with the fixed hint after snapshot-bound review. The unhinted pass falls outside the [difficulty criteria](../../CONTRIBUTING.md#task-difficulty-and-validation). The [registered-draw controls](demo/research-results-provenance/evidence/registered-draws/) test execution, scoring and hint placement with scripted agents. The previous Codex helper and its settings are historical.

The [0.2.0 archive](demo/research-results-provenance/evidence/signed-draws/) uses the original V2 verifier. Run `node "$p/authoring/check-signed-evidence.cjs"` with Git history containing `347dd39`, or pass the path to an LF export of that revision's LifePack directory. The [older controls](demo/research-results-provenance/evidence/README.md) and [December 7 batch](demo/research-results-provenance/evidence/openai-2026-12-07/) retain their historical inputs and grades.
