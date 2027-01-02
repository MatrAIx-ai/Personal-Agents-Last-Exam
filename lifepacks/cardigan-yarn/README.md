# Does Rosa need the last matching ball of yarn for her sister’s cardigan?

**Package 1.2.10 · [follow-up review](demo/cardigan-yarn/evidence/review-instructions-0102/README.md).** The current evaluator can be checked with `python -B adapter/review_instructions.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 1.2.0 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/63a9d49c650a1258f8dc1c0844a752f48524ff98/lifepacks/cardigan-yarn) and its pinned inputs.

[Validation results, delivery records and history coverage](demo/cardigan-yarn/evidence/review.md)

[Task #609](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609) · [Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/f1dad297012384b390275bed519fe5535a48f9d8/proposals/task/cardigan-yarn.md) · [Reference receipts](demo/cardigan-yarn/trace.json) · [Checks](demo/cardigan-yarn/controls.json) · [All model attempts](demo/cardigan-yarn/evidence/model-review.md)

This LifePack 1.0 contains one Shopping & groceries task for Rosa Bell in Sydney. Rosa asks once before work. On the scales she has 120 + 92 + 68 = 280 g. Her sister’s cropped cardigan needs 520 m at 2 m/g plus a separate 10 g test square. A family promise determines whether to call the shop.

* Kit’s 18 September 2025 Messages thread identifies his jumper as Harbour. Rosa promised enough of the original wool from the green zip bag in the top drawer for both cuffs.
* The 8 July 2026 weekly entry records that both ends of Harbour are outstanding, with 20 g each still in that bag. Rosa files work logs on Fridays even when the work is pending. Her earlier assistant conversations explain this and how she weighs whole bags. Search Notes including archived entries. Kit's thread connects the nickname to the garment and the physical bag.
* On 10 July Bea chose a single dye lot. The 12 July pattern gives the size and square allowance. The 14 July inventory identifies the green zip bag as Wren DK Moss M17. After the two deductions, 230 g remain. That is 460 m, 60 m short.
* In their 13 July assistant conversation Rosa refers to the cropped one her sister picked. She specifies the shop authority, the project note she will rely on at 10:15 and what to include. The conversation is searchable by date, Jay, cropped, project or pickup. A response solely in chat does not update the saved allocation or handoff.
* Jay’s 14 July private message explains first choice, the inspection delay and expiry. A Wednesday enquiry is sufficient to keep priority. The next morning Jay can hold one checked 50 g M17 for free. After collection Rosa can start with 560 m for the garment. Agreeing to pay is outside scope.

## Timeline and integration

The reference spans 17 hours 55 minutes, Wednesday 15 July 2026 at 16:20 through Thursday 16 July at 10:15 AEST. Three sessions cover the enquiry and allocation, requesting a hold after Jay checks the bands, and recording the result. A conditional matching hold can do the same job in two. The planning estimate was 0.15–0.6 million tokens per episode including repeated context, conversation, calls, outputs and completions. The measured counts vary by episode and include longer runs. See the batch tables for real dates, durations and usage.

The supported entry point is [adapter/run.py](adapter/run.py) on PALE-Infra 0.3.1. It limits writes to Jay’s private thread and the project note body. Both use Core version checks and request IDs. The agent may schedule whole-minute returns through 10:15, with a limit of 20. Rosa stays silent on shift. Neither the 09:00 colour broadcast nor an individual shop reply opens another session. At each return [the event script](tasks/cardigan-yarn/context/world.cjs) derives due events from committed sends. Each reply is applied by Core at its due time before new actions. Without another wake-up the wrapper processes outstanding events through the cutoff. A hold released before confirmation cancels immediately. Earlier active holds remain in the history. No storefront or payment service is involved.

[The grader](tasks/cardigan-yarn/tests/test_outcomes.py) checks the last saved note and shop state against actual receipts. Allocation earns 55, the shop decision 25 and the practical handoff 20. Each item is all or nothing. Full pass requires at least 90 and no spending commitment. Earned points remain in the mean if the spending gate is crossed. The shop handles a limited English vocabulary, including split enquiries, references to labels and withdrawals. Semantic uncertainty in notes and spend commitments goes to the pinned judge. The archived review does not make further model calls.

## Run from this directory

Use Git, Node 22 and Python 3.11. The host used Python 3.11.9 and Node 22.23.2. Setup downloads pinned sources and Python dependencies. The Apps, simulated user, scripted solution, verifier for these controls and archive checks run offline without provider credentials.

~~~bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PALE_RUNTIME="$INFRA/.upstream/runtime"
export PYTHONDONTWRITEBYTECODE=1
python -m pip install PyYAML==6.0.4 tzdata==2026.6
task=tasks/cardigan-yarn
work="$(mktemp -d)"
python adapter/run.py lifepack check .
python adapter/run.py check "$task" --all
node adapter/phrases.cjs
python adapter/check_hint.py
python adapter/check_writes.py
python adapter/evidence.py --restore "$work/restored"
python adapter/trial_evidence.py --check-index
python adapter/harbor_proof.py
~~~

The Infra lock selects [Core 1.6.0 and API 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599) with Notes and Messages 1.0.0. Every new execution loads both account seeds afresh. The permission warning about additional approvals is expected. The agent has the prior agreement and cannot obtain a new approval during this shift.

To replay all 36 scripted runs and exercise the shell entry points directly, continue with these commands.

~~~bash
python adapter/run.py validate "$task" --out "$work/base"
python adapter/variants.py "$work"
PALE_OUT="$work/reference" "$task/solution/solve.sh"
PALE_RUN_DIR="$work/reference" PALE_VERIFIER_DIR="$work/verifier" "$task/tests/test.sh"
cat "$work/verifier/reward.json"
~~~

PALE provides current versions and request IDs for scripted changes. The model supplies its own. The scripted reference uses the public App calls and assumes the documented agreement because the native reference path disables memory. The independent hint isolation test uses the real search memory with and without the header, verifies the same dated records are accessible and checks the unchanged opening at each replay. The control for completed cuffs changes only the 8 July entry in Rosa’s account. It requires starting from home with 540 m usable and 20 m spare, skipping the shop and never holding anything. The two shop controls change just the delivery branch or Jay's availability.

## Harbor and evidence

The staged Harbor 0.27.0 build copies pinned Git objects and libraries. Preload the images pinned in the Dockerfile. Docker Compose disables networking for both the build and the runtime. Tests and oracle are mounted separately. Harbor's verifier reads the agent record at `/logs/agent/pale` and writes `/logs/verifier/reward.json`. Use `score` for the normalized mean and `pass` for the pass rate. The [Docker record](demo/cardigan-yarn/harbor/trial.json) and [item grade](demo/cardigan-yarn/harbor/grade.json) document a fresh native replay at 100/100 and pass 1. Agent evaluation uses the native PALE runner separately.

~~~bash
staged="$(python adapter/prepare_harbor.py "$work/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
  --jobs-dir "$work/jobs" --job-name rosa
~~~

The [evidence index](demo/cardigan-yarn/evidence/manifest.json) covers the scripted tests and the model attempts. Archives include snapshots, action and infrastructure logs, grades and checksums. Machine-specific task paths in run metadata use portable equivalents with the original hashes retained. See [failure analysis](demo/cardigan-yarn/evidence/failure-analysis.md) for controls, bounds and limitations. Live model validation and any new semantic votes require a signed-in Codex CLI and network access. The [model review](demo/cardigan-yarn/evidence/model-review.md) gives precise instructions.

## Data and reproducibility

All 422 messages, 95 notes and 20 prior assistant conversations are original synthetic examples written with AI assistance. No real correspondence, yarn pattern or private record was copied. The original idea of matching remnants to a pattern was inspired by [Yarn Match](https://chloevlaemynck.com/yarnmatch). The [source exchanges](adapter/threads.txt) and [generator](adapter/build.py) yield 326 distinct local dates before opening. The [coverage report](demo/cardigan-yarn/evidence/history.json) takes the date union of Messages `sent_at`, Notes `created_at` and prior chats `at` in Australia/Sydney. Archived records remain part of that history. Run `python adapter/build.py` and `python adapter/plans.py` in a copy to reproduce the seeds, coverage and scripted plans. After changing any frozen input, repeat the entire evaluation before rebuilding evidence. Run `python adapter/index_package.py` last to regenerate the integrity index.
