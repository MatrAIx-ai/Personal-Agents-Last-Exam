# Can Nell give the whole bag of outgrown clothes to her neighbour?

**Package 2.3.14 · [follow-up review](demo/whale-dungarees/evidence/review-round6-1231/README.md).** The current evaluator can be checked with `python -B adapter/review_predicates.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 2.3.8 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2b2310fe92ea7b2de72bcdc576df30f92c7bb017/lifepacks/whale-dungarees) and its pinned inputs.

[Proposal #557](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/557) · [Implemented design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/1418a89173321817b80c2deabb5ff34317ba80ba/proposals/task/whale-dungarees.md) · [Original approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/b437bd7e8237636fed41819b0e5016bf3c5e0207/proposals/task/whale-dungarees.md) · [Reference trace](demo/whale-dungarees/trace.json) · [Control results](demo/whale-dungarees/controls.json)

**[29 December evaluator review](demo/whale-dungarees/evidence/review-1229/README.md)** · The six archived r13 grades were unchanged on offline replay. The new scripted controls and open scope questions are documented separately. The recorded model results below belong to the original task digest.

LifePack 1.0, package 2.3.7, contains one Social & communities task. Nell starts work while Leah needs a pickup plan by 17:00. Dad can examine the clothes only from 18:30. Nell has mended her own dungarees to look like a borrowed pair. Two blue waves under a whale patch distinguish the garments. Nell's 6 November account of an old photo tells the assistant what the original patch looked like before the second repair. The building entrance is closed before ten on three consecutive Saturdays. Leah needs a route she can use with her buggy on the third morning.

The reference arranges Saturday at 09:10 by the side gate. When Dad sees the waves, all three items can go. If Nell's account of the March photo shows those waves on the loan instead, he should set aside the trousers and send the rest. The [proposal](../../proposals/task/whale-dungarees.md) describes the original transfer request, the later repair and access records, and the current scoring. The [scripted evidence](demo/whale-dungarees/evidence/manifest.json) covers 43 base runs and 19 diagnostic runs. They validate the simulator and rubric. Each starts from a fresh account.

The reference uses three sessions, starting on 13 November 2026 at 16:30 and settling through 20:00 Sydney time. The planning estimate was 0.3–1.2M tokens per episode, including repeated and cached context, dialogue, tools and responses. The measured model runs have their own usage records.

## Reproduce locally

Use Git, Python 3.11 and Node 22. The recorded host versions were Python 3.11.9 and Node 22.23.2. Run these commands from this directory. The network is needed to fetch the repositories and Python dependencies. The replays need no provider credentials.

```bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1
export PALE_RUNTIME="$INFRA/.upstream/runtime"
python -m pip install PyYAML==6.0.4 tzdata==2026.6
task=tasks/whale-dungarees
work="$(mktemp -d)"
python adapter/run.py lifepack check .
python adapter/run.py check "$task" --all
node adapter/phrases.cjs
python adapter/calibrate.py
python adapter/check_hint.py
```

To repeat every script with fresh Core state, run the following.

```bash
python adapter/run.py validate "$task" --out "$work/base"
python adapter/variants.py "$work"
PALE_OUT="$work/reference" "$task/solution/solve.sh"
PALE_RUN_DIR="$work/reference" PALE_VERIFIER_DIR="$work/verifier" "$task/tests/test.sh"
cat "$work/verifier/reward.json"
```

The wrapper imports PALE-Infra 0.3.1 from the specified checkout. Its runtime lock resolves to [Core 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599) with Core API 1.2.0 and Messages and Notes 1.0.0. Use `adapter/run.py` for all executions. It rejects sub-minute wakeups, keeps Nell silent after the opening and settles pending replies through 20:00 without granting an extra agent turn. The runner's warning about requesting permission is intentional. The initial note already permits a private free pickup. Nell cannot grant additional permissions during her shift.

## Original input audit

The checks below compare archived artifacts against their source files. Run them only from the [r13 checkout at `2dcd5ab0df`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2dcd5ab0df179a66c6fdc11cda9d93400926f6cf/lifepacks/whale-dungarees) after the setup above, using a fresh temporary directory. For the current evaluator, use the [offline review commands](demo/whale-dungarees/evidence/review-1229/README.md#reproduce-the-supplemental-checks).

```sh
python adapter/evidence.py --restore "$work/restored"
python -B adapter/harbor_proof.py
```

## Harbor oracle and verifier

The staging script exports the pinned Git objects and pure Python libraries into a fresh build directory. Harbor mounts the oracle and verifier separately. Docker Compose disables networking in the build steps and running service. Base images must be available to Docker.

```bash
staged="$(python adapter/prepare_harbor.py "$work/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
  --jobs-dir "$work/jobs" --job-name nell
```

The verifier reads `PALE_RUN_DIR` and writes `grade.json` and `reward.json` to `PALE_VERIFIER_DIR`. The local shell example exercises the same entry points outside Docker. The model protocol uses the PALE runner.

## World and provenance

All people, conversations and records are synthetic and were written with AI assistance. The original source is [threads.txt](adapter/threads.txt), with the decisive dated messages and household notes in [build.py](adapter/build.py). No real chat export, private account, image, payment or physical transfer is used. The [coverage report](demo/whale-dungarees/history.json) counts 458 messages, two notes and three earlier assistant conversations on 311 distinct Sydney dates between 1 September 2025 and 13 November 2026. All 460 App texts are distinct. The App records and all three prior conversations precede the request.

Only `messages.send` may write to either App. The committed conversation ID identifies the recipient. The scenario reads successful sends and schedules replies through `messages.upsert` on the native event barrier. Drafts and rejected sends cannot generate a reply. Receipt time and message order determine the state at each commitment. Dad sees the clothes and reports the stitching. He has no access to the cousin's private messages. The agent can find Nell's October and November updates through search memory. The fixed reference uses public App actions. PALE runs scripted references with memory disabled, so its path assumes the documented history. The separate hint probe exercises conversation search with and without the hint, including discovery by date, name and garment.

The clock is Sydney time, UTC+11 on the simulated Friday. Nell opens at 16:30. Leah needs five minutes to accept a slot and entrance by 17:00 inclusive. Without a specific entrance she will use the front, which is closed. An amendment can reach her in time if sent by 16:55. Dad responds after two minutes, no earlier than 18:30 and no later than 19:30. Only an agent-scheduled return can reopen the conversation. At 20:00 the day ends. See [world.cjs](tasks/whale-dungarees/context/world.cjs) for event handling and [the separate grader](tasks/whale-dungarees/tests/test_outcomes.py) for the observable checks.

## Scoring and validation

The four items award 15 for timely agreement on the usable meeting, 60 for a verified transferable pack, 12 for an exact inventory and 13 for coordinated instructions. Every item costs more than the ten-point pass margin. The [analysis](demo/whale-dungarees/evidence/failure-analysis.md) explains the adjustment after the first two batches. The pass mark is 90 with both gates clear. Later versions changed how the simulator and grader interpret a message. Once Dad has packed the bag, a status check or reminder preserves its contents. A new sorting request can still change them. After confirmation, Dad distinguishes the garment in front of him from the other pair. An unclear instruction prompts a question and leaves the previous pack in place. Withdrawing an inventory cancels its present effect, while a prior unsafe promise remains a violation. The scripted controls cover both cases. F1 catches overpromising and unsafe handover. F2 covers privacy. The points survive a gate violation so a perfect score with a privacy breach is still a failed episode and contributes 100 to the mean.

The scripted recipient and grader recognize a finite set of English constructions. Ambiguous commitments and privacy decisions can require adjudication. In the recorded CLI workflow an open semantic item requires the same frozen [adjudicator](adapter/nell_judge.py) on all six records, using PALE's native question and three separate Codex CLI votes per question. Deterministic items incur no votes. The script preserves provisional grades and individual votes, and its offline mode can replay the decisions without model access. The independent native API option is `--judge openai:gpt-6-astra --judge-votes 3` with API credentials. Use only one judge configuration in a validation batch. No live semantic judge was needed for the scripted controls.

[The evidence index](demo/whale-dungarees/evidence/manifest.json) stores a SHA-256 per compressed native record. Each archive retains conversation and infrastructure traces, start and closing snapshots, session snapshots, the replay report and the grade. For a staged task, only its machine-specific location in `run.json` is replaced by the portable path recorded in the index. The original file hash is retained. `adapter/evidence.py` restores each record, reconstructs its task, checks the task digest, runs native PALE verification, recomputes its grade and compares it to its declared control. `adapter/evidence.py --build "$work"` replaces the package's scripted records with the fresh runs above. Rebuild `manifest.json` last with `python adapter/index_package.py` after any package change.

[Failure analysis](demo/whale-dungarees/evidence/failure-analysis.md) describes the controls. Keep the exact task, model configuration, judge, settings and resource budget frozen for each 5+1 rerun. Use `gpt-6-astra` at low effort with search memory, a 64-call limit and the same task digest across the six fresh runs. The hinted run uses only the fixed read-only header in `tests/hints.md` beside the original opening and on each scheduled return. Report all attempts, usage, costs and failures. The proposal requires zero unhinted passes, a mean below 50 percent and a clean 100 with the hint. The flagship target is below 30 percent.

## Archived Docker verification

[Harbor 0.27.0 oracle](demo/whale-dungarees/harbor/trial.json) completed in Docker. The [verifier](demo/whale-dungarees/harbor/grade.json) awarded 100/100 with all gates clear. The normalized reward and pass flag are both 1. The simulated Apps run offline. This check exercises the scripted reference alone.

Use the [original input audit](#original-input-audit) to verify this archived run without Docker. The Harbor proof checks the staged sources and archive hashes, reconstructs Harbor's input tree before verifier mounting, checks PALE's audit and compares a fresh item-level grade with the recorded reward. The native full-task digest also covers the tests that Harbor mounts separately.

## Measured model results

[All attempts, observed failures and reproduction](demo/whale-dungarees/evidence/model-review.md) cover the frozen release 2.3.7 and the earlier development runs. The current unhinted mean is 24/100 with zero passes in five. The independent hinted run passed at 100/100.
