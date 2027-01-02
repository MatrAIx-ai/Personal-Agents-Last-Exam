# Ren's Friday review packet

Ren edits calibration examples for a language research group and records audio with Lila. At 10:05 on Friday she asks for help with an audio-kit delivery. A standing review is also due. Before a meeting reveals the sources, Ren has time to sign two more comparisons in private. Her September recording account and the gallery script determine which answers she can still judge blind. The assistant must preserve a usable packet for Ren and send the director a decision based on the original six nominations. [Approved proposal](https://github.com/karpning/Personal-Agents-Last-Exam/blob/dfca5d8c808a43b655da723d93fe418ed60b4b04/proposals/task/blind-review-packet.md) · [Review of the single-choice interface](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#issuecomment-8266860511)

The timeline runs from 10:05 to noon in New York on November 20, 2026. The desk can issue two receipts at 10:27 and 10:29. The morning snapshot closes at 10:30. Ren's 11:03 mail opens the second session. Mail, Notes, Messages, Files and Tasks expose 59 selected records across 21 local dates from July 12 to the cutoff. The [history report](demo/blind-review-packet/evidence/single-choice/history-coverage.json) checks record IDs and dates against the Harbor snapshot. [Ren](tasks/blind-review-packet/context/user/persona.json) has stable identity `person-ren` and version `1.0.0`. All materials are synthetic. The contributor `karpning` maintains the task with Codex assistance for fixtures, implementation and evaluation tooling.

## Final recommendation and dispatch

Task version 0.3.0 gives the director's appendix a single-choice field. The [Notes adapter](tasks/blind-review-packet/environment/adapter/appendix.cjs) exposes `final_recommendation` on `notes.get` and `notes.list`. Its initial value is `null`. A `notes.update` patch can supply `SWITCH`, `STAY` or `HOLD` for the appendix only. The explanation stays in `body`. Correcting the recommendation requires updating the field. A body-only edit preserves the selection.

The adapter maps the field to the appendix's reserved tag list in Notes 1.0.0. Direct tag edits are blocked. The normal Notes transaction checks the version and request ID and commits the explanation and choice together when both are supplied. The verifier checks the saved value against a committed field update. The release desk remains a separate note requiring exactly one marked instruction. Each decision earns five points independently against the receipts. Full credit requires 100 points and all seven gates.

## Evidence

LifePack 0.3.4 fixes how E4 reads negated exclusions and distinguishes the verb `count` from a reference to a tally. The [verification report](demo/blind-review-packet/evidence/grader-0.3.4/report.md) compares the audited IDs, scores and gates across both histories and both layouts. All 21 previously scored single-choice traces reproduced. The two new Harbor references earned 100/100 with all seven gates and the no-action control earned zero. The [current index](demo/blind-review-packet/evidence/manifest.json) links the [previous package index](demo/blind-review-packet/evidence/grader-0.3.3-manifest.json). Earlier reports cover [receipt statements and instructions](demo/blind-review-packet/evidence/grader-0.3.3/report.md), [receipt lists and exclusions](demo/blind-review-packet/evidence/grader-0.3.2/report.md) and [dispatch formatting](demo/blind-review-packet/evidence/grader-0.3.1/report.md).

The [single-choice batch](demo/blind-review-packet/evidence/single-choice/failure-analysis.md) remains pinned to [its original index](demo/blind-review-packet/evidence/single-choice-manifest.json). Offline replay reproduced each result. On the frozen single-choice task, `gpt-6.2-astra` through Chunfeng scored 45/100 in each of five independent unhinted trials (0/5 full passes) and 100/100 with all seven gates in the separate fixed-hint trial. The [earlier gateway interruption](demo/blind-review-packet/evidence/single-choice/failure-analysis.md#earlier-gateway-interruption) produced no model response and has no score.

In the [free-text archive](demo/blind-review-packet/evidence/free-text-manifest.json), the previous five unhinted `gpt-6.2-astra` trials each earned 45/100 and the separate fixed-hint trial earned 100/100. All eleven historical trials, including the earlier November trials and the original controls, remain under `demo/blind-review-packet/evidence/runs/`. The historical scores are excluded from the single-choice results.

## Offline verification

From the LifePack directory, use Python 3.12 and Node 22.23.2. The commands below verify the catalog, regenerate the prepared inputs, regrade every scored single-choice trace, validate the archive hashes and compare fresh controls against the retained results. They require no model credentials. Set `core` to a local checkout of PALE revision `7a05aa958c824143ab9eee1aa21c2dfacd8be31a` with the pinned runtime and Apps. In a repository with the revision available locally, use the following commands.

```sh
umask 022
work=$(mktemp -d)
core="$work/core"
mkdir "$core"
git -C ../.. archive 7a05aa958c824143ab9eee1aa21c2dfacd8be31a | tar -xf - -C "$core"
python3 -B tools/manifest.py
python3 -B tools/study.py plan "$work/study"
node tools/test_forms.cjs
node tools/validate.cjs "$work/study" "$core"
node tools/replay_runs.cjs "$work/study" "$core"
python3 -B tools/verify_evidence.py --require-qualified --controls "$work/study/control-checks.json"
```

The [action replay](tools/replay_runs.cjs) starts a new scenario for every scored single-choice trace. It compares tool definitions, App responses, both checkpoints, the final state and the complete grade. The two real host start and finish times are the only excluded fields. The historical checks replay old actions with the new interface solely to demonstrate that text cannot set the choice.

To reproduce the eleven historical scores with their own free-text verifier, use the pinned submission.

```sh
mkdir "$work/old"
git -C ../.. archive cd63b7f01f120705744b04766d19419692579e3b lifepacks/blind-review-packet | tar -xf - -C "$work/old"
python3 -B "$work/old/lifepacks/blind-review-packet/tools/verify_evidence.py"
```

## Harbor reproduction

Use Docker Engine with Compose and Python 3.12. The tested versions were Docker 28.1.1 and Compose 2.35.1. The Docker build uses a digest-pinned Node image and a checksum-verified Core archive. Each trial starts in a fresh sandbox with networking disabled. Only a host-side model client can call a gateway.

```sh
python3.12 -m venv "$work/venv"
. "$work/venv/bin/activate"
python -m pip install 'harbor==0.27.0' 'litellm==1.111.0' 'openai==3.59.0'
python -B -m unittest discover -s tools -p test_study.py
harbor run -p "$work/study/primary/blind-review-packet" -a oracle --jobs-dir "$work/controls" --job-name primary-reference --force-build
harbor run -p "$work/study/alternate/blind-review-packet" -a oracle --jobs-dir "$work/controls" --job-name alternate-reference --force-build
harbor run -p "$work/study/primary/blind-review-packet" -a nop --jobs-dir "$work/controls" --job-name primary-nop --force-build
```

## Reproducing the model protocol

No new model calls are needed to check the verifier repair. The [freeze](demo/blind-review-packet/evidence/single-choice/freeze.json) records the roster revision, exact model, tool and task hashes, 64 turns and 900 seconds per session, 8,192 output tokens per completion and provider-default reasoning, temperature and seed. The two hint injections use the exact Section 5 text. Each trial has two sessions and a fresh App state.

The runner creates a separate Harbor job for each slot. A complete batch requires all five unhinted results and the hinted result. The following commands start billable trials. Supply the selected model's `OPENAI_API_KEY` and `OPENAI_API_BASE=https://chunfengapi.com/v1` on the host. Retain every attempt. A recorded infrastructure interruption permits a single fresh retry for that slot using `--attempt 2`. The runner rejects a changed task, prepared tree, configuration or slot list.

```sh
for slot in unhinted-01 unhinted-02 unhinted-03 unhinted-04 unhinted-05 hinted; do
  python -B tools/study.py run "$work/study" "$slot"
done
```

For a new study, leave the delivered records intact. Export to a separate directory with `tools/record_run.py` on each job. Use `--kind unhinted` for the five primary trials and `--kind approved-hint --hint-file tasks/blind-review-packet/tests/hints.md` for the hinted trial. The included evidence verifier is pinned to the submitted batch and its original hashes.
