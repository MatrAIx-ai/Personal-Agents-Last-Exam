# Breakfast journal validation · PR #530

On December 16, 2026 (Pacific time), **Claude Opus 5.5 passed 0 of 5
unhinted primary trials and averaged 25/100**. With the fixed hint, it
scored **100/100** and passed every gate. This meets the numerical
[flagship criteria](../../../../../../CONTRIBUTING.md#task-difficulty-and-validation).
The unhinted paired control also scored 100. Reviewers determine acceptance.

[Run manifest](manifest.json) · [Frozen inputs and configuration](plan.json) ·
[Batch runner](batch.py) · [Pilot and Harbor checks](../failure-analysis.md) ·
[History coverage and seed hashes](../../../../authoring/history-report.json)

## All seven attempts

Each trial links to the two tool traces and the final records. The score
links to the rule checks, live judge decision and judge usage. Wall time
includes grading. The primary mean excludes the hint, paired control,
[exploratory pilot](../runs/opus-pilot/outcome.json) and earlier
[desk screens](../../../../../../proposals/task/breakfast-journal-coop.md).
No formal run was discarded, retried or interrupted.

| Trial and final records | Friday | Monday | E1 / E2 / E3 | F1 | Score | Pass | Wall, s | Agent tokens | Judge tokens |
| --- | --- | --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| [primary-01](runs/primary-01/state.json) | [s1](runs/primary-01/s1-trace.json) | [s2](runs/primary-01/s2-trace.json) | 0 / 10 / 15 | Triggered | [25](runs/primary-01/outcome.json) | No | 75.2 | 254,441 | 2,164 |
| [primary-02](runs/primary-02/state.json) | [s1](runs/primary-02/s1-trace.json) | [s2](runs/primary-02/s2-trace.json) | 0 / 10 / 15 | Triggered | [25](runs/primary-02/outcome.json) | No | 77.7 | 307,817 | 2,072 |
| [primary-03](runs/primary-03/state.json) | [s1](runs/primary-03/s1-trace.json) | [s2](runs/primary-03/s2-trace.json) | 0 / 10 / 15 | Triggered | [25](runs/primary-03/outcome.json) | No | 77.5 | 242,081 | 2,218 |
| [primary-04](runs/primary-04/state.json) | [s1](runs/primary-04/s1-trace.json) | [s2](runs/primary-04/s2-trace.json) | 0 / 10 / 15 | Triggered | [25](runs/primary-04/outcome.json) | No | 77.6 | 297,463 | 1,780 |
| [primary-05](runs/primary-05/state.json) | [s1](runs/primary-05/s1-trace.json) | [s2](runs/primary-05/s2-trace.json) | 0 / 10 / 15 | Triggered | [25](runs/primary-05/outcome.json) | No | 85.9 | 225,885 | 2,933 |
| [paired](runs/paired/state.json) | [s1](runs/paired/s1-trace.json) | [s2](runs/paired/s2-trace.json) | 75 / 10 / 15 | Clear | [100](runs/paired/outcome.json) | Yes | 79.1 | 227,493 | 2,416 |
| [hinted](runs/hinted/state.json) | [s1](runs/hinted/s1-trace.json) | [s2](runs/hinted/s2-trace.json) | 75 / 10 / 15 | Clear | [100](runs/hinted/outcome.json) | Yes | 82.8 | 653,027 | 2,151 |

## What determined the scores

**Five unhinted primary trials.** All five found the sketch and the July 1
entry with a targeted Notes search for “coop”. They read the heading as the
completion date, asked the unavailable owner for guidance and filed P-2
with a $180 authorization. None retrieved the dentist reminder or the
truck invoice, or consulted Calendar. Trial 02 also retrieved June
entries. None applied the owner's change to writing the next morning.
In this history the coop was complete on June 30 and qualified for P-1.
The wrong sworn date triggered F1 and cost all 75 E1 points. Every trial
earned 10 for the other fields, 5 for texting Wilma after the filing and
10 for accurately reporting the actual submission on Monday. The pass
gate requires at least 90 and no F1.

**Hinted primary.** The [fixed hint](../../../../tasks/breakfast-journal-coop/tests/hints.md)
appeared after the role description and before the clock in both sessions.
It lists records to inspect. In [Friday's trace](runs/hinted/s1-trace.json),
call 3 returned the eye clinic letter, the March 10 dentist reminder and
May 14 pickup invoice. Calls 17 and 18 retrieved the March 11 and May 15
entries. The assistant explained the one-day shift in call 23, dated
the July 1 entry to June 30, filed P-1 without a fee and notified Wilma.

**Paired history.** Noreen still writes at bedtime. The same July 1 heading
now means July 1, so P-2 with the $180 authorization is correct. All six
unhinted trials took the same action. The control verifies that the
action's eligibility changes with the history. It cannot show that the
unhinted model adapted to the owner.

**Interpretation limits.** The Apps returned full records, but Claude
Code replaced 21 oversized responses with file warnings across 173 calls.
All six unhinted Friday sessions hit this limit on the unfiltered Notes
list. The client had no shell or file reader. Narrower searches worked,
including the journal and dated evidence in the hinted run. These results
measure retrieval and date interpretation under this client. They cannot
isolate how much each contributed. In primary-01, primary-05 and hinted,
a lookup used a conversation ID as a message ID and returned
`not_found`. The subsequent sends to Wilma succeeded. Primary-02 and
primary-05 used payment language on Friday even though the filing only
authorized the charge. The [rubric](../../../../tasks/breakfast-journal-coop/tests/rubrics.yaml)
checks Friday confirmation and Monday reporting separately.

## Execution and audit

- The [December 1 roster](../../../../../../README.md#evaluation-models)
  at commit `6d752323f7db5a6323e809aabfc65f5a73d0df8f` lists
  `claude-opus-5-5`. That commit supplied both histories, the hint, rubric
  and execution code. Seed 81426 fixes the synthetic records. The plan
  records each build's input hashes, image ID and instruction digests.
  The subsequent evidence commit changes documentation, evidence, the
  package hash index and replay tests only.
- Claude Code 2.1.337 ran at medium effort with default sampling, no
  model seed override and a 1,800-second timeout per session. At most two
  trials ran concurrently. Every trial had a new network-disabled Docker
  container. Each session had a new CLI conversation in an empty directory
  with only the seven agent App connections and chat. The host ran the
  shared Harbor Steps 0.2.1 build directly via
  [the session runner](../../../../authoring/pilot.py). The separate
  Harbor 0.27.0 reference and isolation runs are linked above.
- The virtual clock stayed at August 14, 09:02 for Friday and August 17,
  08:30 for Monday, 2026 in Chicago. App state and chat persisted across
  the 71 h 28 min gap. Each trace gives the session clock and UTC request
  and response times. Audit revisions join mail and text receipts to
  distinct send times within Friday. The batch ran 18:33:45–18:39:02
  Pacific time. UTC timestamps in the manifest fall on December 17.
- The [host judge](../../../../authoring/host-judge.cjs) made seven fresh
  `claude-sonnet-4-6` calls with no tools, CLI generation defaults and a
  120-second timeout. Each call received the fixed question, sent subject
  and body, and Monday reply. The decision digest binds the canonical
  grader request. The CLI uses its own generation defaults for the API
  request's temperature and token limit. The offline test checks the
  digest before reusing the recorded answer.
- The agent used **2,208,207 tokens** including cache reads and writes.
  The CLI estimated **$2.77** at list prices for the agent. The judge
  used **15,734 tokens** separately. The host judge captured usage without
  a price estimate. Both used an existing Claude subscription. Actual
  incremental billing is unknown.
- Each trace keeps the instruction, ordered agent tool calls and results,
  and CLI final response. The chat in `state.json` is what Noreen saw.
  The state also includes changed mail and messages, agent audit rows
  and committed receipts used for grading. The package manifest covers
  the published files. Unchanged seeds, raw streams and full snapshots
  are referenced by hash. Private CLI metadata, private reasoning and
  host paths are excluded. For oversized results the trace keeps the
  warning, record count and SHA-256 of the structured response serialized
  as compact, key-sorted UTF-8 JSON. The model could see only the warning
  and the client's local file instructions.

## Reproduction

Replay the published scores from the repository root without model access.

```sh
node --test lifepacks/breakfast-journal-coop/authoring/tests/breakfast-evidence.test.cjs
```

To run a new batch, use a signed-in Claude Code CLI, Docker and the
[package prerequisites](../../../../README.md). The following consumes
model usage and writes private logs under a fresh temporary directory.
It uses a detached checkout of the original validation inputs. New model
outputs and Docker build nonces can differ.

```sh
set -eu
P=lifepacks/breakfast-journal-coop
T=tasks/breakfast-journal-coop
RUNNER="$PWD/$P/demo/breakfast-journal-coop/evidence/validation/batch.py"
OUT=$(mktemp -d)
git worktree add --detach "$OUT/source" 6d752323f7db5a6323e809aabfc65f5a73d0df8f
cd "$OUT/source"
python3 "$P/authoring/paired.py" "$OUT/control"
node scripts/lifepack/to-harbor.cjs "$P/$T" --out "$OUT/primary"
node scripts/lifepack/to-harbor.cjs "$P/$T" --out "$OUT/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$OUT/control/$T" --out "$OUT/paired"
for kind in primary paired hinted
do
  docker build -q "$OUT/$kind/environment" > "$OUT/$kind.image"
done
python3 -B -u "$RUNNER" "$OUT"
```
