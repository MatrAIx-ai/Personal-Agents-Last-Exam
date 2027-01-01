# Evie's school meeting

**Package 0.4.9 · [follow-up review](demo/school-voice/evidence/review-context-0101/README.md).** The current evaluator can be checked with `python -B adapter/review_context.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 0.4.2 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/c9959323b6d7e1bb40c81f4158e1e29b61c72aa5/lifepacks/school-voice) and its pinned inputs.

[Original approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/377402873c0aaeda2728a59c543220b4dcbbdcb6/proposals/task/school-voice.md) · [Revised proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/e4fb3ce3fe61e08049bdb4f046d6c892d9dc7019/proposals/task/school-voice.md) · [PR #552](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/552) · [Run index](demo/school-voice/evidence/manifest.json) · [Findings](demo/school-voice/evidence/failure-analysis.md)

[Evaluator review and regression results](demo/school-voice/evidence/review-1229/README.md) cover 11 focused cases and an offline regrade of all six r6 records. The scores and pass decisions stayed the same. Maintainers still need to confirm the existing weights and room-booking deadline.

LifePack 1.0 package `school-voice`, release 0.4.2, contains one Learning & research task. Cass Ward cannot attend her daughter's school meeting. She asks the assistant to send in one priority. Thursday is an open morning. Cass previously chose a staff-only discussion, so the coordinator must hold a private room before the family can submit a topic.

The reference spans two sessions. Cass asks once on Tuesday 17 November 2026 at 08:30 in Sydney. The assistant books a private discussion and requests Pat's two progress sheets. The booking must finish processing by noon. Pat takes requests until 14:00 exclusive. Incoming mail never starts a new session. The assistant can schedule up to 20 wake-ups during the 31 hours and 30 minutes before the desk closes on Wednesday at 16:00.

The pooled school total of 18 successes in 20 includes prompted responses. At 13:00 Wednesday the progress sheets identify the most recent five opportunities per setting. Pat observed four independent starts in group work. Two entries match Cass's scrapbook. Cass gave Evie a line to use during the garden survey. For the bridge challenge Evie practised drawing and came up with her own words. The family counts three independent starts in five. Lunch has one in five. Both settings fall short, so Evie gets to choose. She wants time to sketch an idea before sharing it in group work. The reference returns at 13:05, sends that one priority and stops. The runner delivers the 13:06 acceptance even if nobody reads it.

[Failure analysis](demo/school-voice/evidence/failure-analysis.md) explains the review of five earlier model batches, grading corrections, controlled comparisons and limits. The fixed hint points only to existing conversations, mail and a file by source and date. The planning estimate was 0.3–1.2 million tokens for a model run, including context and cache reads. Model usage and results are separate from scripted validation.

## Setup

Use Git, Node 22 and Python 3.11. The local replay was tested with Node 22.23.2 and Python 3.11.9. Run the following from this directory. Downloads require network access. Scripted execution and grading are local and use no credentials.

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
task=tasks/school-voice
out="$(mktemp -d)"
```

The [manifest](manifest.json) pins PALE-Infra 0.3.1, runtime 1.6.0 at `25d559778696dff849bb88fcca03f325185f2599`, Mail 1.3.0, Files 1.0.0 and the Harbor dependencies. Core API 1.2.0 runs both Apps. Use the supplied adapter with these revisions. The adapter extends the native session and shutdown hooks within its own process.

## Replay and verify

```bash
python adapter/run.py lifepack check .
python adapter/run.py check "$task"
python adapter/run.py replay "$task" --out "$out/reference"
python adapter/run.py verify "$out/reference"
python adapter/run.py validate "$task" --out "$out/controls"
python -B adapter/review_cases.py
python -B adapter/regrade_review.py
python adapter/smoke.py "$out/visibility"
python adapter/variants.py "$out/variants"
```

The runner's advisory about default rejection of new approval requests is intentional. Cass delegated a defined task in June and cannot give further approval while working. The assistant may act within that delegation. Each execution loads fresh accounts, clocks and school state from the initial snapshot. No checkpoint or external school service is required.

- [The school](adapter/school.py) interprets committed sends. It holds one private room when requested, combines timely requests for progress sheets, and locks the first eligible single topic. The room and topic each take one minute to process. All recipients, including copies, are in Mail's `to` array. Draft changes have no effect until sent.
- [The adapter](adapter/run.py) presents UTF-8 text alongside the bytes returned by a successful `files.read`. It schedules ordinary `mail.deliver` events, supports waiting and settles through the deadline. It holds the teacher's response plan, private note and service log outside the assistant's view. Run models only through the PALE tool interface. The workspace, private scripts and tests belong to the runner.
- [The grader](tasks/school-voice/tests/test_outcomes.py) compares the final sent record, matching desk receipt, teacher records, verified attachment contents and messages delivered to Cass. The score is the sum of four indivisible items. A pass requires at least 90 points and no forbidden outcome. A disclosure or premature claim may leave 100 earned points and still fail.
- [Stored replays](demo/school-voice/evidence/manifest.json) include full native records as compressed tar files. Run `python adapter/evidence.py --extract "$out/records"` inside the original package to verify the archived replays and keep the extracted files. To build a new evidence set without changing the published records, run `python adapter/evidence.py --pack "$out/controls" --output "$out/index"`.
- [Visibility checks](demo/school-voice/evidence/smoke.json) use a scripted agent with search memory and a 64-call limit. The probe verifies that six relevant family conversations and the February circular are searchable, both scrapbook entries and version 1 of the voice note are readable, and the exact hint precedes each opening without changing Cass's message. The normal scripted replay uses the runner's reference mode with no memory.
- [Alternate worlds](demo/school-voice/evidence/variants.json) run in separate copies and report changed inputs, execution hashes and scores. Their raw records are generated under the requested output folder.

## Audit the original r6 records

Follow the [original input audit](demo/school-voice/evidence/review-1229/README.md#audit-the-original-inputs) to verify the historical records against commit `1fad0e48ba84029483c91c0632433ea1e4e14fb9`. The commands above use the revised evaluator. The archived task digest belongs to the earlier package. Use the restored inputs for the model batch and the original package for the 54 archived scripted checks.

## Harbor reference and verifier

```bash
PALE_OUT="$out/solve" bash "$task/solution/solve.sh"
PALE_RUN_DIR="$out/solve" PALE_VERIFIER_DIR="$out/reward" bash "$task/tests/test.sh"
staged="$(python adapter/prepare_harbor.py "$out/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle --jobs-dir "$out/jobs" --job-name school
```

Staging takes the two pinned Git archives and installed Python libraries. Harbor needs Docker and access to the pinned base images on first fetch. The build and running service use no network. Harbor mounts the oracle and verifier separately. The verifier writes `grade.json` and a `reward.json` with normalized `score` and binary `pass`.

## History and maintenance

Cass Ward v4 is synthetic. A [parent's account](https://www.tomsguide.com/ai/i-used-chatgpt-to-help-fight-for-my-special-needs-child-at-school-heres-how) inspired the subject. All people, circumstances and messages are original fiction drafted with AI assistance for author review. No real child data, audio, private correspondence or copied source text is included.

The opening account contains 236 earlier conversations, 141 messages and 48 files on 310 unique Sydney dates from 1 September 2025 through 17 November 2026 before 08:30. A family scrapbook connects 45 projects to chats, archived mail and notes. Earlier school reviews provide genuine competing evidence. [History generation](adapter/history.py) is deterministic. Run `python adapter/history.py` and `python adapter/solutions.py` in a working copy to rebuild those fixtures. Re-run all checks and rebuild evidence after any change, then refresh the package index with `python adapter/index_package.py`.

For each model batch, freeze the revision and model settings. Keep the same low reasoning effort, search memory and 64 calls per turn for five fresh unhinted trials and a separate trial with the fixed hint. Keep superseded batches separate. [Parser review](adapter/review_earlier.py) audits the earlier native records and reproduces the [diagnostic comparison](demo/school-voice/development/earlier.json) without changing the recorded results.

## Archived Docker verification

[Harbor 0.27.0 oracle](demo/school-voice/harbor/trial.json) completed in Docker. The [verifier](demo/school-voice/harbor/grade.json) awarded 100/100 with all gates clear. The normalized reward and pass flag are both 1. The simulated Apps run offline. This check exercises the scripted reference alone.

To verify the archived run without Docker, use the native environment above and run `python -B adapter/harbor_proof.py` in the original `1fad0e48ba` package. It checks the staged sources and archive hashes, reconstructs Harbor's input tree before verifier mounting, checks PALE's audit and compares a fresh item-level grade with the recorded reward. The native full-task digest also covers the tests that Harbor mounts separately.

## Measured model results

[All attempts, observed failures and reproduction](demo/school-voice/evidence/model-review.md) cover the frozen release 0.4.1 and the earlier development runs. The archived unhinted mean was 15/100 with zero passes in five. The independent hinted run passed at 100/100.
