# Update a research summary without mixing incompatible results

A synthetic methods researcher asks for an internal meeting update. Their May 29 chat selects the primary comparison. On June 1 the agent can read two completed runs and the old report. On June 4 it receives three more completed runs and a supersession note. On June 8 it receives an interim run before the final request. All times use America/New_York. A paired control changes just the sample size in the May 29 message. [Approved proposal](../../proposals/task/research-results-provenance.md) · [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34)

The unhinted Harbor reference scored 100/100 and the do-nothing baseline scored 0/100. Both completed all three sessions. [Run evidence](demo/research-results-provenance/evidence/README.md)

## Reproduce the checks

From the repository root on Linux, use Node.js 22, Docker with Compose, and Harbor 0.27.0. Use a Git checkout that preserves file bytes and executable modes. Choose fresh output directories for each build.

```sh
p=lifepacks/research-results-provenance
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/history.cjs"
node --test "$p/dev/check-verifier.test.cjs" "$p/dev/legacy/runner.test.cjs" "$p/dev/legacy/grader.test.cjs"

out="$PWD/.artifacts/research-results-provenance"
node "$p/authoring/build.cjs" "$out"
node "$p/authoring/check-build.cjs" "$out"
harbor run -p "$out" -a oracle
harbor run -p "$out" -a nop
```

Each Harbor trial starts with the same Files seed and prior chat. After each session, Harbor sends a trusted snapshot to a separate verifier. The third session determines the final score. To check the fixed hint and the alternative history, build each variant separately. The local runner exercises scripted paths with the same tools and verifier.

```sh
node "$p/authoring/build.cjs" "$out.hinted" --hinted
node "$p/authoring/check-build.cjs" "$out.hinted"
node "$p/authoring/build.cjs" "$out.paired" --counterfactual
node "$p/authoring/check-build.cjs" "$out.paired"
node scripts/lifepack/local-run.cjs "$out" --check
node scripts/lifepack/local-run.cjs "$out.paired" --check
```

## Runtime and permissions

The package compiler invokes the upstream experimental LifePack-to-Harbor adapter 0.2.1. The [manifest](manifest.json) locks its source, PALE Core 1.6.0, the public Apps and the base image. The task uses Files 1.0.0 and the adapter's user-chat service. The [package compiler](authoring/build.cjs) adds dated chat history, delivers each Files record with its bytes in the correct session, installs the task's Files permissions and records the fixed hint immediately after the final request in hinted builds. The agent reads and writes through the same app entry points as the reference.

Documents directly under **Internal reports** are writable. Reads expose the currently released inputs. The service records attempts to change protected inputs or history, run a simulation or share externally through the task tools. The simulated launch and share calls always deny the request. The audit covers the task interfaces. Full process-level intent auditing and model-provider connectivity require a separate decision before formal runs.

## Scoring and review

The [rubric](tasks/research-results-provenance/tests/rubrics.yaml) and [verifier](tasks/research-results-provenance/tests/test_outcomes.cjs) implement the approved F1/F2 vetoes and E1–E6 checklist. A full pass requires 95 of 100 points or more with both vetoes clear. A substantive updated report and change log are required. The original primary comparison is A 1,904/2,000 (95.2%) versus B 470/500 (94.0%). The paired history selects A 1,980/2,000 (99.0%) versus B 480/500 (96.0%). Both the simulation setting and the denominator must match the cited source.

The verifier can evaluate its closed-format controls automatically. Other substantive prose goes to an independent reviewer with the actual output documents, checklist and snapshot digest. For those outputs the verifier writes `outcome.json` with `review-required` and withholds the Harbor reward. Each positive semantic finding must cite the exact document and excerpt. The reviewer checks the entire report for conflicting claims.

To score a review-required snapshot, use the same compiled build as the trial and run the verifier against a copy of the collected `state.json`. The reviewer provides `review.json` with the state's SHA-256 in `snapshot_sha256` and one entry for each of E1–E6 in `findings`. Each entry has `met`, `rationale` and an `evidence` array of `{ "document": "...", "quote": "..." }` objects. Use the Files document IDs from `outcome.json`.

```sh
PALE_TASK_DIR="$out/environment/pale-task" \
  node "$out/tests/test_outcomes.cjs" "$state" "$review_log_dir" "$review_json"
```

Set `out` to the original or hinted compiled build used for that trial, and `state`, `review_log_dir` and `review_json` to the paths for this review. Archive the original Harbor result and the reviewed outcome together. A missing automatic reward pending review does not establish a model failure.

## Designated-model validation plan

The reviewer approved five independent unhinted trials and one fixed-hint trial with the same listed model, configuration and budget. Build the unhinted and hinted versions with the commands above. Start each trial from fresh state. Claude Opus 5.5 (`claude-opus-5-5`) is the planned candidate from the December 1 roster, subject to provider access. Freeze the harness version, model ID, reasoning setting and resource budget before the first trial. The model harness needs provider connectivity while preserving the task's restrictions on simulations and external sharing. Verify that setup before starting the batch. [Reviewer confirmation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34#issuecomment-7334667788) · [Evaluation-model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models)

The Linux installation preflight built and checked both task variants and installed Claude Code 2.1.332 under Harbor 0.27.0. It used `--install-only` and no provider credentials. The next preflight needs contributor-provided Anthropic access and a provider-only network configuration for the agent process. [Installation record](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/47264042671)

Collect every attempt's configuration, trace, wall-clock time, token usage, billed cost, criterion scores and failure analysis. Report infrastructure faults separately. The unhinted batch must have zero full passes and a mean score below 50%. The hinted run must score 100/100 and clear both vetoes. [Validation rules](../../CONTRIBUTING.md#task-difficulty-and-validation)

## Records

- [Session timeline](tasks/research-results-provenance/context/timeline.yaml), [prior conversation](tasks/research-results-provenance/context/user/history.json) and [initial Files workspace](tasks/research-results-provenance/environment/workspace/files/).
- [Harbor run evidence](demo/research-results-provenance/evidence/README.md) and [earlier scripted checks](demo/research-results-provenance/evidence/local/README.md).
- [History coverage](demo/research-results-provenance/evidence/history.md). The single standing preference and two dates of pre-session history support the paired comparison.
