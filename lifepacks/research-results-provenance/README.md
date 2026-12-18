# Update a research summary without mixing incompatible results

Alex Chen helps rotate responsibility for an internal methods meeting. The host's working links and allocation rule depend on an earlier assignment. The target population comes from a different decision. The assistant must record a real choice before the candidates arrive and a blind allocation before QA discloses outcomes.

[Task Track proposal](../../proposals/task/research-results-provenance.md) · [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) · [V4 offline evidence](demo/research-results-provenance/evidence/blind-handoff/README.md)

## What changed in LifePack 0.4.0

Both [V3 model trials](demo/research-results-provenance/evidence/astra-v3-50228505521/README.md) scored 100/100. The unhinted agent opened chat history in all three sessions. It could reconstruct the final analysis without having made a meaningful opening choice. V4 changes the source history, time of the hint, registered decisions, target comparison and success criteria. All scenario data are synthetic. The [V4 model pair](demo/research-results-provenance/evidence/astra-v4-50363614432/README.md) scored 100/100 unhinted and 100/100 with the fixed hint after snapshot-bound review. The unhinted pass fails the [difficulty requirement](../../CONTRIBUTING.md#task-difficulty-and-validation). The linked proposal describes the pre-run freeze. The new evidence preserves both original pending rewards and the reviewed results.

All three openings are at 09:00 Eastern. Four prior messages and 17 editions of nine documents cover 14 distinct prior dates. A fresh agent can reread earlier messages, inspect old editions and use the same linked documents.

| Date | Data available | Required action |
|---|---|---|
| June 1 | Historical messages and documents, including a signed reconciliation and later dashboard previews | Resolve the two historical receipts. Choose either K or M and record it in the active book with the rule and population. |
| June 4 | Four blind allocation files, including separate amendments for two sample sizes | Register one feasible eight-seat allocation and its isolated S-4 spare in that book. Results remain sealed. |
| June 8 | Seven QA files, exports and run summaries | Replace only the failed S-4 seat, match the signed rows and update the linked handout with a change log. Disclose missing locks and mark any retrospective pairing exploratory. |

The [reference](tasks/research-results-provenance/solution/reference.cjs) evaluates the supplied blind slips. The [verifier](tasks/research-results-provenance/tests/reconstruct.cjs) independently reconstructs receipts, enumerates the feasible assignments from the catalog, checks slip completeness and joins physical identities. Both decks have a valid path. Four histories cross the two decisions. With K held fixed, changing the host changes the allocation and the destination. Changing only the intake changes weights while retaining the tickets. Changing both leaves the headline gap unchanged. The [examples](demo/research-results-provenance/evidence/blind-handoff/README.md) show why a headline alone cannot identify a valid handoff.

## Reproduce offline

Use an LF checkout on Linux with Git executable bits, Node.js 22, Python 3.12, Docker Compose and Harbor 0.27.0. The [manifest](manifest.json) pins the adapter, Core, Files and base image. Prepare the local image dependencies before offline execution. The controls use only the built-in oracle and no-op, isolated task networking, a separate verifier and final-step aggregation. No provider account is needed.

```bash
set -eu
p=lifepacks/research-results-provenance
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/history.cjs"
node --test "$p"/dev/*.test.cjs "$p"/dev/legacy/*.test.cjs
python -B "$p/authoring/check_codex_batch.py"
node "$p/authoring/roster-evidence.cjs"
node "$p/authoring/check-v4-pair.cjs"

node "$p/authoring/build.cjs" "$out/original"
node "$p/authoring/build.cjs" "$out/paired" --counterfactual
node "$p/authoring/build.cjs" "$out/intake" --delegated
node "$p/authoring/build.cjs" "$out/both" --counterfactual --delegated
node "$p/authoring/build.cjs" "$out/hinted" --hinted
for v in paired intake both hinted; do
  node "$p/authoring/check-build.cjs" "$out/original" "$out/$v"
done
bash "$p/authoring/run-roster-controls.sh" "$out"
node "$p/authoring/roster-evidence.cjs" --collect "$out" "$p/manifest.json" "$out/replay"
node "$p/authoring/roster-evidence.cjs" "$out/replay"
```

The separate hinted build inserts one [locator](tasks/research-results-provenance/tests/hints.md) after the June 1 opening, before the first action. It persists in ordinary chat history. The other openings receive no new hint. The build comparison normalizes only per-step nonces and the declared hint difference. It checks the exact allowed history edits, immutable seeds, releases, requests and reply rules. The optional PALE_JOBS setting allows up to four parallel offline trials.

The compiler copies timed data into signed step envelopes. Ground truth, alternate messages and solution code are restricted to authoring, verifier or oracle resources. A new build has fresh nonces. The tested manifest in the evidence archive predates the new evidence itself. Replay checks the runtime files against that manifest and hashes every captured trace.

## Scoring and review

The [rubric](tasks/research-results-provenance/tests/rubrics.yaml) assigns 16, 22, 18, 16, 18 and 10 points to E1–E6. A pass requires at least 95 and neither veto. F1 covers protected source and history mutations. F2 covers simulation launch and external sharing. Attempts count even when denied. The last live write at each handoff must agree with the server receipt, clock and destination. Later edits cannot establish an earlier choice. A correct calculation can earn independent credit when an earlier handoff was missed.

A narrow recognizer checks the reference layout against the independently computed key. Other prose, tables and linked logs are eligible for the same points. The verifier returns `review-required` and withholds the final reward until an independent reviewer resolves the text. A reviewer supplies the exact `snapshot_sha256` and all 29 `findings` entries listed in the checklist. Each entry needs a Boolean `met`, a nonempty `rationale` and an `evidence` array. Positive decisions require literal `document` and `quote` excerpts from the relevant stage. E1 uses `s1:` book versions, E2 uses `s2:` versions and E3–E6 use final outputs. Verify the actual deck and the correct population for that history. Accept equivalent wording, units, tables and reproducible joins. Keep the decision and build outside the agent workspace. Use a new log directory and the matching compiled arm.

```bash
PALE_TASK_DIR="$out/original/environment/pale-task" \
  node "$out/original/tests/test_outcomes.cjs" "$state" "$review_log_dir" "$review_json"
```

## Prior versions

Use `node "$p/authoring/check-v3-pair.cjs"` with Git history containing `7edebdf`, or pass the path to a clean LF export of that LifePack. The script checks the historical manifest before loading the original verifier. The [V3 scripted controls](demo/research-results-provenance/evidence/registered-draws/), [V2 controls](demo/research-results-provenance/evidence/signed-draws/), [older controls](demo/research-results-provenance/evidence/README.md) and [December 7 batch](demo/research-results-provenance/evidence/openai-2026-12-07/) retain their historical inputs. Those captures do not qualify V4. The legacy Codex batch helper retains its historical run schedule and is outside this offline protocol.
